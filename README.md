# Event-Management-System
Application requirement

1.User Authentication
2.create edit and delete
3.Register for events and unregister
4.only edit or delte events you created 
5.image upload

🔧 Core Technologies
Node.js + Express.js

JWT (JSON Web Tokens for authentication)

Multer (for image upload handling)

bcrypt (for password hashing)

dotenv (for environment variables)

Middleware (for auth, error handling, validation)

🧱 Key Building Blocks
1. User Authentication
Register/Login endpoints (/api/auth/register, /api/auth/login)

Password hashing with bcrypt

Token generation using jsonwebtoken

Middleware to verify JWT and attach user to request

2. Event Creation, Edit, Delete
Protected routes for authenticated users only

Each event links to its creator (createdBy: userId)

Middleware to validate if the authenticated user is the event owner before allowing edit/delete

3. Image Upload
Use multer for image upload in POST /events

Store in local filesystem (/uploads) or cloud (e.g. AWS S3 or Cloudinary)

Image path saved in DB under event schema

4. Event Registration / Unregistration
Create a registration schema or maintain an array in User/Event schema

Routes:

POST /events/:id/register – register for event

DELETE /events/:id/register – unregister

Check if already registered before allowing

5. Authorization Rules
auth.js – checks JWT and populates req.user

ownership.js – checks if req.user.id matches event.createdBy

✅ Additional Considerations
Validation: Use libraries like Joi, express-validator, or custom validation middleware

Error Handling: Centralized error handler with try-catch or Express error middleware

Rate Limiting & Security: helmet, cors, express-rate-limit for best practices

Testing: Postman collections or integration testing with Jest/Supertest
