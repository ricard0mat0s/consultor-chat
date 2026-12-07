export interface CreateUserDto {
  username: string;
  email: string;
  password: string;
}

export interface UserResponse {
  id: number;
  username: string;
  email: string;
  createdAt: Date;
}

export interface UserAuthRecord extends UserResponse {
  password: string;
}
