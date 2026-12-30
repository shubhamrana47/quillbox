import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { initDatabase } from '../src/db.js';
import { createApp } from '../src/app.js';
import type express from 'express';

describe('Quillbox API Integration Tests', () => {
  let app: express.Express;

  beforeEach(() => {
    const db = initDatabase(':memory:');
    app = createApp(db);
  });

  it('creates, renames, edits, sanitizes, and persists rich-text documents', async () => {
    // Create
    const createRes = await request(app)
      .post('/api/documents')
      .set('x-user-id', 'usr_maya')
      .send({
        title: 'Sprint Notes',
        content: '<h1>Sprint</h1><p><strong>Bold</strong> and <em>italic</em></p><script>alert(1)</script>',
      })
      .expect(201);

    const docId = createRes.body.document.id;
    assert.equal(createRes.body.document.title, 'Sprint Notes');
    assert.match(createRes.body.document.content, /<strong>Bold<\/strong>/);
    assert.doesNotMatch(createRes.body.document.content, /<script>/);

    // Rename & edit
    await request(app)
      .patch(`/api/documents/${docId}`)
      .set('x-user-id', 'usr_maya')
      .send({
        title: 'Sprint 14 Notes',
        content: '<h2>Updated</h2><ul><li>Item A</li><li><u>Underlined</u></li></ul>',
      })
      .expect(200);

    // Reopen and verify persistence
    const getRes = await request(app)
      .get(`/api/documents/${docId}`)
      .set('x-user-id', 'usr_maya')
      .expect(200);

    assert.equal(getRes.body.document.title, 'Sprint 14 Notes');
    assert.match(getRes.body.document.content, /<h2>Updated<\/h2>/);
    assert.match(getRes.body.document.content, /<u>Underlined<\/u>/);
  });

  it('imports .md and .txt files into editable docs, supports appending, and rejects unsupported types', async () => {
    // Import Markdown as new document
    const mdRes = await request(app)
      .post('/api/documents/import')
      .set('x-user-id', 'usr_maya')
      .attach('file', Buffer.from('# Release Plan\n\n- **Item 1**\n- *Item 2*\n'), 'release_plan.md')
      .expect(201);

    assert.equal(mdRes.body.mode, 'created');
    assert.equal(mdRes.body.document.title, 'release plan');
    assert.match(mdRes.body.document.content, /<h1>Release Plan<\/h1>/);
    assert.match(mdRes.body.document.content, /<strong>Item 1<\/strong>/);

    // Append a .txt file into the newly created doc
    const appendRes = await request(app)
      .post('/api/documents/import')
      .set('x-user-id', 'usr_maya')
      .field('targetDocumentId', mdRes.body.document.id)
      .attach('file', Buffer.from('Follow-up note\n\nSecond paragraph.'), 'appendix.txt')
      .expect(200);

    assert.equal(appendRes.body.mode, 'appended');
    assert.match(appendRes.body.document.content, /Follow-up note/);
    assert.match(appendRes.body.document.content, /Second paragraph\./);

    // Reject unsupported file type
    const badRes = await request(app)
      .post('/api/documents/import')
      .set('x-user-id', 'usr_maya')
      .attach('file', Buffer.from('%PDF-1.4 fake'), 'resume.pdf')
      .expect(400);

    assert.match(badRes.body.error, /Unsupported file type/i);
  });

  it('enforces owner, editor, and viewer sharing permissions end to end', async () => {
    // Maya creates a private document
    const createRes = await request(app)
      .post('/api/documents')
      .set('x-user-id', 'usr_maya')
      .send({ title: 'Architecture RFC', content: '<p>Initial draft</p>' })
      .expect(201);

    const docId = createRes.body.document.id;

    // Samira cannot access before sharing
    await request(app).get(`/api/documents/${docId}`).set('x-user-id', 'usr_samira').expect(403);

    // Maya shares with Samira as viewer
    await request(app)
      .post(`/api/documents/${docId}/shares`)
      .set('x-user-id', 'usr_maya')
      .send({ userId: 'usr_samira', role: 'viewer' })
      .expect(200);

    // Samira sees it in shared list, not owned list
    const listRes = await request(app)
      .get('/api/documents')
      .set('x-user-id', 'usr_samira')
      .expect(200);

    assert.equal(
      listRes.body.owned.some((d: { id: string }) => d.id === docId),
      false
    );
    const sharedEntry = listRes.body.shared.find((d: { id: string }) => d.id === docId);
    assert.ok(sharedEntry);
    assert.equal(sharedEntry.role, 'viewer');

    // Viewer cannot edit content
    await request(app)
      .patch(`/api/documents/${docId}`)
      .set('x-user-id', 'usr_samira')
      .send({ content: '<p>Unauthorized edit</p>' })
      .expect(403);

    // Maya upgrades Samira to editor
    await request(app)
      .post(`/api/documents/${docId}/shares`)
      .set('x-user-id', 'usr_maya')
      .send({ userId: 'usr_samira', role: 'editor' })
      .expect(200);

    // Editor can edit content
    const editRes = await request(app)
      .patch(`/api/documents/${docId}`)
      .set('x-user-id', 'usr_samira')
      .send({ content: '<p>Collaborator edit saved</p>' })
      .expect(200);

    assert.match(editRes.body.document.content, /Collaborator edit saved/);

    // Editor still cannot rename or delete
    await request(app)
      .patch(`/api/documents/${docId}`)
      .set('x-user-id', 'usr_samira')
      .send({ title: 'Hijacked Title' })
      .expect(403);

    await request(app)
      .delete(`/api/documents/${docId}`)
      .set('x-user-id', 'usr_samira')
      .expect(403);

    // Maya revokes Samira's access
    await request(app)
      .delete(`/api/documents/${docId}/shares/usr_samira`)
      .set('x-user-id', 'usr_maya')
      .expect(200);

    // Samira is blocked again
    await request(app).get(`/api/documents/${docId}`).set('x-user-id', 'usr_samira').expect(403);
  });
});
