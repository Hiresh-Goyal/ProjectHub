# 🚀 ProjectHub — Project Management Application

ProjectHub is a full-stack project management application designed to help teams organize projects, manage tasks, and collaborate through company-based workspaces. It includes user authentication, role-based access control, company management, and project management functionality.

🌐 **Live Demo:** [ProjectHub](https://projecthub-app.vercel.app/)

---

## ✨ Features

### 🔐 Authentication and Security
- User registration and login.
- Secure authentication and authorization using Spring Security.
- Role-based access control to manage permissions.

### 🏢 Company Management
- Create a company workspace or join an existing company using an invitation code.
- Organize users and projects within their respective company workspaces.
- Support for company-level administration.

### 👥 Role-Based Access Control

ProjectHub supports three roles:

| Role | Description |
|---|---|
| **Global Admin** | Has system-wide administrative access to manage users and oversee companies. |
| **Company Admin** | Manages their company's workspace, including members and company-level administration. |
| **Company Member** | Accesses projects and users according to their permissions and project involvement. |

### 📁 Project Management
- Create new projects.
- View project details and project listings.
- Update existing projects.
- Delete projects.

### ✅ Task Management
- Organize tasks associated with projects.
- Manage task-related information within the application.

### ☁️ Cloud Deployment
- Frontend deployed on Vercel.
- Backend deployed on Render.
- PostgreSQL database hosted on Neon.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Motion |
| Backend | Java, Spring Boot, Spring Security |
| Database | PostgreSQL |
| Data Access | Spring Data JPA, Hibernate |
| Build Tool | Maven |
| Deployment | Vercel, Render, Neon |

---

## 🏗️ Project Structure

```text
ProjectHub/
├── frontend/
│   ├── e2e/              # mock backend + Playwright suites
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.ts
│
├── backend/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/
│   │   │   └── resources/
│   │   └── test/
│   └── pom.xml
│
└── README.md
```

*The structure above is representative; adjust it if your repository contains additional folders or files.*

---

## ⚙️ Getting Started

Follow these steps to run ProjectHub locally.

### Prerequisites

Make sure you have the following installed:

- [Git](https://git-scm.com/)
- [Node.js and npm](https://nodejs.org/)
- [Java JDK](https://adoptium.net/) — use a version compatible with the backend's Maven configuration.
- [Apache Maven](https://maven.apache.org/) or the project's Maven Wrapper.
- A PostgreSQL database, either local or hosted.

### 1. Clone the Repository

```bash
git clone https://github.com/Hiresh-Goyal/ProjectHub
cd ProjectHub
```

### 2. Configure the Backend

Navigate to the backend directory:

```bash
cd backend
```

Configure your database connection and other environment-specific settings using the environment variables expected by your Spring Boot configuration.

For example, your environment may require:

```env
DB_URL=your_postgresql_connection_url
DB_USERNAME=your_database_username
DB_PASSWORD=your_database_password
FRONTEND_URL=http://localhost:5173
JWT_SECRET=a_base64_string_of_at_least_32_random_bytes
COOKIE_SECURE=false
COOKIE_SAME_SITE=Lax
```

Use the exact variable names referenced in your backend configuration. Keep real credentials in environment variables and **never commit secrets to GitHub**.

A few of these matter for signing in:

- `JWT_SECRET` signs the access tokens. It must be Base64 text that decodes to at least 32 bytes; `openssl rand -base64 32` makes one.
- `FRONTEND_URL` lists the web addresses allowed to use the app, separated by commas, written exactly as the browser shows them (scheme, host and port, no trailing slash). It decides CORS, and sign-in, token refresh and sign-out are refused with `403 Origin not allowed` from any other address.
- `COOKIE_SECURE` and `COOKIE_SAME_SITE` set the refresh-token cookie. Keep `false` and `Lax` locally. In production use `true`, and `None` only if the frontend and backend are on different sites (see [`frontend/README.md`](frontend/README.md) for why serving both from one address is better).

Start the backend using Maven:

```bash
mvn spring-boot:run
```

If the project includes the Maven Wrapper, you can use `./mvnw spring-boot:run` on Linux/macOS or `mvnw.cmd spring-boot:run` on Windows.

The backend's local URL and port depend on your application configuration. The frontend must be configured to point to the running backend.

### 3. Configure the Frontend

Open a new terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install the dependencies:

```bash
npm install
```

In development the frontend calls `/api/v1` on its own origin and the Vite dev server proxies it to the backend on `http://localhost:8080`, so no `.env` file or CORS setup is needed. If your backend runs elsewhere, point the proxy at it:

```bash
DEV_PROXY_TARGET=http://localhost:9090 npm run dev
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:5173` (not `127.0.0.1`, which `FRONTEND_URL` does not list by default). For configuration, deployment, how permissions map to the UI, and tests, see [`frontend/README.md`](frontend/README.md); the design system is in [`frontend/DESIGN.md`](frontend/DESIGN.md).

Signing in calls `POST /api/v1/auth/login`, which returns a 15-minute access token and sets a 7-day refresh token in an HttpOnly cookie. The frontend keeps the access token in memory only and renews it with `POST /api/v1/auth/refresh`, so a reload or a new tab keeps you signed in and signing out (`POST /api/v1/auth/logout`) ends the session on the server too.

---

## 🔗 API Overview

The backend exposes REST APIs under the `/api/v1` base path.

The project management API includes endpoints for:

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/projects` | Retrieve projects |
| `GET` | `/api/v1/projects/{id}` | Retrieve a project by ID |
| `POST` | `/api/v1/projects` | Create a project |
| `PUT` | `/api/v1/projects/{id}` | Update a project |
| `DELETE` | `/api/v1/projects/{id}` | Delete a project |

These endpoints are subject to the application's authentication and authorization rules.

---

## 🔒 Security Considerations

- Never commit database credentials, authentication secrets, or production environment files.
- Configure CORS for the frontend origins that should be allowed to access the backend.
- Keep production environment variables in the deployment platform's settings.
- Ensure backend authorization rules protect company-specific data and restrict actions according to user roles.

---

## 📚 Learning Outcomes

Building ProjectHub provided hands-on experience with:

- Full-stack application development.
- Designing and implementing RESTful APIs.
- Authentication and role-based authorization.
- Relational database integration using PostgreSQL and JPA.
- Structuring a Spring Boot application into controller, service, repository, and DTO layers.
- Environment-based configuration and cloud deployment.
- Organizing application features around company-based workspaces.

---

## 🌐 Try ProjectHub

**Live Application:** https://projecthub-app.vercel.app/

Explore the application and its project management workflow.

---

## 👨‍💻 Contributing

Suggestions and improvements are welcome. To contribute:

1. Fork the repository.
2. Create a feature branch.
3. Commit your changes.
4. Open a pull request describing your changes.

---

## 📄 License

A license has not yet been specified. Add a license file before presenting the project as open source, so others know how they may use, modify, and distribute the code.

---

**Built with ☕ Java, React, Spring Boot, and PostgreSQL.**