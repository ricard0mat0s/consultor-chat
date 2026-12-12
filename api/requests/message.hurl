

# Health check
GET {{base_url}}/
HTTP 200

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

POST {{base_url}}/chats/
Authorization: Bearer {{access_token}}
Content-Type: application/json
{
}
HTTP 201
[Captures]
chatId: jsonpath "$.id"

POST {{base_url}}/chats/{{chatId}}/messages/
Authorization: Bearer {{access_token}}
Content-Type: application/json
{
  "text": "Hello, World"
}
HTTP 201

POST {{base_url}}/chats/
Authorization: Bearer {{access_token}}
Content-Type: application/json
{
}
HTTP 201
[Captures]
chatId: jsonpath "$.id"

POST {{base_url}}/chats/{{chatId}}/messages/
Authorization: Bearer {{access_token}}
Content-Type: application/json
{
  "text": "Hello, World"
}
HTTP 201
