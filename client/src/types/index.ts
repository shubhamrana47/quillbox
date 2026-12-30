export type AccessRole = 'owner' | 'editor' | 'viewer';

export interface User {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  avatarColor: string;
}

export interface DocumentShare {
  userId: string;
  name: string;
  email: string;
  roleLabel: string;
  avatarColor: string;
  role: 'viewer' | 'editor';
  sharedAt: string;
}

export interface DocumentSummary {
  id: string;
  title: string;
  sourceFilename: string | null;
  createdAt: string;
  updatedAt: string;
  role: AccessRole;
  shareCount: number;
  owner: {
    id: string;
    name: string;
    email: string;
    avatarColor: string;
  };
}

export interface DocumentDetail {
  id: string;
  title: string;
  content: string;
  sourceFilename: string | null;
  createdAt: string;
  updatedAt: string;
  role: AccessRole;
  owner: User;
  shares: DocumentShare[];
}
