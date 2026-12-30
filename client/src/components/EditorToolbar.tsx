import type { Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Undo2,
  Redo2,
  FileUp,
} from 'lucide-react';

interface EditorToolbarProps {
  editor: Editor | null;
  canEdit: boolean;
  onImportIntoDraft: () => void;
}

export function EditorToolbar({ editor, canEdit, onImportIntoDraft }: EditorToolbarProps) {
  if (!editor) return null;

  return (
    <div className="toolbar-bar" role="toolbar" aria-label="Text formatting">
      <div className="toolbar-group">
        <button
          type="button"
          className={`tool-btn ${editor.isActive('heading', { level: 1 }) ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          disabled={!canEdit}
          title="Heading 1"
          aria-label="Heading 1"
        >
          H1
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('heading', { level: 2 }) ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          disabled={!canEdit}
          title="Heading 2"
          aria-label="Heading 2"
        >
          H2
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('paragraph') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().setParagraph().run()}
          disabled={!canEdit}
          title="Body text"
          aria-label="Body text"
        >
          Body
        </button>
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group">
        <button
          type="button"
          className={`tool-btn ${editor.isActive('bold') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleBold().run()}
          disabled={!canEdit}
          title="Bold"
          aria-label="Bold"
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('italic') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          disabled={!canEdit}
          title="Italic"
          aria-label="Italic"
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('underline') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          disabled={!canEdit}
          title="Underline"
          aria-label="Underline"
        >
          <Underline size={15} />
        </button>
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group">
        <button
          type="button"
          className={`tool-btn ${editor.isActive('bulletList') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          disabled={!canEdit}
          title="Bulleted list"
          aria-label="Bulleted list"
        >
          <List size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('orderedList') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          disabled={!canEdit}
          title="Numbered list"
          aria-label="Numbered list"
        >
          <ListOrdered size={15} />
        </button>
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group">
        <button
          type="button"
          className="tool-btn"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!canEdit || !editor.can().undo()}
          title="Undo"
          aria-label="Undo"
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          className="tool-btn"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!canEdit || !editor.can().redo()}
          title="Redo"
          aria-label="Redo"
        >
          <Redo2 size={15} />
        </button>
      </div>

      <span className="toolbar-spacer" />

      {canEdit && (
        <button
          type="button"
          className="tool-btn"
          onClick={onImportIntoDraft}
          title="Import .txt, .md, or .docx into this document"
        >
          <FileUp size={14} />
          <span>Append file</span>
        </button>
      )}
    </div>
  );
}
