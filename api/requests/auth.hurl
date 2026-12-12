# Health check
GET {{base_url}}/
HTTP 200


# Register a new user
POST {{base_url}}/auth/register
Content-Type: application/json
{
  "username": "ricardo",
  "email": "{{email}}",
  "password": "{{password}}"
}
HTTP 201
[Asserts]
jsonpath "$.email" == "{{email}}"
jsonpath "$.password" not exists


# Login (captures accessToken and refreshToken)
POST {{base_url}}/auth/login
Content-Type: application/json
{
  "email": "{{email}}",
  "password": "{{password}}"
}
HTTP 200
[Captures]
access_token: jsonpath "$.accessToken"
refresh_token: jsonpath "$.refreshToken"
[Asserts]
jsonpath "$.accessToken" isString
jsonpath "$.refreshToken" isString
jsonpath "$.user.email" == "{{email}}"


# Refresh tokens (rotates pair)
POST {{base_url}}/auth/refresh
Content-Type: application/json
{
  "refreshToken": "{{refresh_token}}"
}
HTTP 200
[Captures]
new_access_token: jsonpath "$.accessToken"
new_refresh_token: jsonpath "$.refreshToken"


# Logout without Bearer token (rejected by global JWT guard)
POST {{base_url}}/auth/logout
Content-Type: application/json
{
  "refreshToken": "{{new_refresh_token}}"
}
HTTP 401


# Logout with Bearer token
POST {{base_url}}/auth/logout
Authorization: Bearer {{new_access_token}}
Content-Type: application/json
{
  "refreshToken": "{{new_refresh_token}}"
}
HTTP 204
