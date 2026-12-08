export interface PublicUser {
  id: number;
  username: string;
  email: string;
  createdAt: Date;
}

export interface UserAuthRecord extends PublicUser {
  password: string;
}

export interface CreateUserInput {
  username: string;
  email: string;
  passwordHash: string;
}
