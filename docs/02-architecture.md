# ResponsePoint — Architecture and Technology Decisions

**Course:** BU-209 Backend Engineering, Week 5  
**Project:** ResponsePoint, Babcock University  
**Status:** Proposed MVP architecture  
**Prepared by:** Team Member 1 and Team Member 2

*Reach out once. Get heard.*

## 1. Project background and scope

ResponsePoint is a web application designed to make it easier for students to report problems to university authorities. A student with a fault in their hall should not have to move from one office to another simply to find out whether anyone is attending to the issue. With ResponsePoint, they can submit a report, receive a tracking code and check its progress. University staff receive the report through a dashboard and update its status as work progresses.

Although the long-term vision covers wider student complaints, the first version will focus on hall faults. A student can provide their hall, room number, matric number, fault type and a short description, with an optional photo and an unsafe flag. Staff can view reports, receive in-app notifications and move reports through the four statuses: Reported, Seen, In progress and Resolved. Automatic routing to named officers, appointments and other complaint categories are reserved for later versions.

## 2. Division of work

| Team member | Responsibility |
| --- | --- |
| Team Member 1 | Level 1 context diagram, ADR-001 on architecture style, and assembly of the final architecture document. |
| Team Member 2 | Level 2 container diagram, ADR-002 on PostgreSQL, technology selection, build vs buy and hosting plan. |
| Both members | Review the proposed decisions against the PRD and confirm the diagrams and ADRs are consistent. |

## 3. Team Member 1: Level 1 system context diagram

The context diagram shows the people and external systems that interact with ResponsePoint. It treats the application as a single system, without exposing internal code or database details. The two user groups come directly from the PRD. The identity provider and private photo storage are proposed external dependencies for the MVP.

```mermaid
flowchart TB
    student["Student<br/>Reports hall faults and tracks progress"]
    staff["Authorised university staff<br/>Review and resolve hall faults"]
    rp["ResponsePoint<br/>Records complaints and tracks their resolution"]
    auth["Identity provider<br/>Verifies user identities"]
    photos["Private photo storage<br/>Keeps optional fault photos"]
    student -->|Submits fault and tracking code| rp
    rp -->|Returns tracking code and current status| student
    staff -->|Reviews reports and updates status| rp
    rp -->|Displays reports and unsafe notifications| staff
    rp <-->|Requests and receives identity verification| auth
    rp <-->|Stores and retrieves authorised photos| photos
```

For example, a student discovers that a pipe in their hall bathroom is leaking. Instead of first looking for the responsible officer, the student reports the fault through ResponsePoint. An authorised staff member sees the report in the dashboard and marks it as Seen, then In progress, and finally Resolved when the fault is fixed. The student can check those updates without making another trip to an office.

The application supports communication through reports and status updates in the MVP. Direct chat, email alerts, automatic escalation and academic complaints are not assumed to be part of the first release.

## 4. ADR-001: Use a modular monolith

**Status:** Proposed  
**Decision owner:** Team Member 1

### Context

ResponsePoint is being designed by a team of two for an initial release centred on hall faults. The student form, report tracking, staff dashboard and notifications all depend on the same report data. The PRD also requires the web application to be fast, accessible, reliable and secure. We need an architecture that allows us to develop and deploy the MVP without creating more infrastructure than the team can manage.

### Decision

Use a modular monolith built with Node.js and Express. The frontend will be written in HTML, CSS and JavaScript, and the backend will be deployed as one application with a PostgreSQL database. Within the backend, authentication, reports, attachments, tracking, staff workflow and notifications will have separate responsibilities and defined interfaces. External identity verification and photo storage will be accessed through backend adapters.

We will organise the backend into routes, middleware, controllers and models, with PostgreSQL as the database layer. Modules share a deployment but should not freely modify each other's data; changes to reports and statuses should pass through the responsible module. This matters because staff must see the same status that students see on the tracking page.

### Alternatives considered

| Architecture | Advantages | Reason for rejection |
| --- | --- | --- |
| Plain monolith | Simple to start, deploy and debug. | Without clear internal boundaries, report logic, permissions and notifications can become tangled as the project expands. |
| Microservices | Each service can be deployed and scaled independently. | Separate services introduce network calls, more deployments and additional monitoring. There is no demonstrated need for this complexity in the MVP. |
| Modular monolith (selected) | One deployment with clearly separated responsibilities. | Requires discipline to preserve module boundaries, but offers a suitable balance for two developers. |

### Consequences

A single backend is easier for the team to deploy and troubleshoot. Report creation, the first status and the staff notification can be committed together in one database transaction. Clear module boundaries also give us room to introduce other complaint categories later without rewriting the entire application.

There are limitations. The application generally scales as one unit, and a backend outage can affect both the student and staff interfaces. The team must maintain module boundaries and test interactions as the project grows; calling an application modular does not automatically make it so.

### Review trigger

Revisit this decision if a particular module consistently needs independent scaling, if several development teams need separate release schedules, or if changes in one module repeatedly disrupt the others. Until there is evidence of such a need, a modular monolith remains the simpler choice.

---

## Team Member 2: Container, database and deployment decisions

## 5. Level 2: Container diagram

ResponsePoint will have two interfaces within the same web application. Students use the reporting form and tracking page, while authorised university staff use a dashboard to review reports and update their status. Both interfaces communicate with the same backend. A container here means an application or a data store, not necessarily a Docker container.

```mermaid
flowchart TB
    student["Student"]
    staff["Authorised university staff"]
    subgraph rp["ResponsePoint system boundary"]
        web["Web client: HTML, CSS, JavaScript<br/>Student form, tracking page and staff dashboard"]
        subgraph trusted["Server-side trust boundary"]
            api["API server: Node.js and Express<br/>Auth, Reports, Attachments, Tracking,<br/>Staff Workflow and Notifications"]
            db[("PostgreSQL<br/>Users, reports, status history and notifications")]
        end
    end
    auth["Managed identity provider<br/>Authenticates users"]
    storage[("Private cloud object storage<br/>Stores optional fault photos")]
    student -->|Reports and tracks faults| web
    staff -->|Reviews reports and updates status| web
    web <-->|HTTPS REST API and JSON or photo upload| api
    api <-->|Parameterized SQL over a protected connection| db
    api <-->|HTTPS identity verification| auth
    api <-->|HTTPS private file operations| storage
```

The browser cannot access PostgreSQL directly. All requests pass through the API, where the backend checks input, identity and permissions before reading or changing data. The identity provider and file storage are proposed managed services; no provider has been confirmed by the team or the university.

### 5.1 Backend components and their responsibilities

| Component | Responsibility | PRD requirement |
| --- | --- | --- |
| Authentication and access control | Authenticate students and staff, check staff permissions and protect restricted endpoints. | Security and privacy requirements |
| Reports | Validate and save the hall, room number, matric number, fault type, description and unsafe flag. | S1, S3 |
| Attachments | Validate optional photos and store them privately. | S2 |
| Tracking | Generate a unique tracking code and return the current status when a valid code is supplied. | S4, S5 |
| Staff workflow | List reports, highlight unsafe cases and manage status changes. | T1, T3 |
| Notifications | Record new-report notifications for staff and highlight unsafe reports. | T2 |

Validation, error handling and logging are shared concerns, rather than separate deployed services.

### 5.2 How a report moves through the backend

Consider a student reporting a faulty electrical socket in their hall. They enter the required details, mark the issue as unsafe and submit the form. The following proposed API flow applies the five backend layers discussed in class.

| Step | Layer | What happens |
| --- | --- | --- |
| 1 | Routes | `POST /api/reports` is matched to the report creation handler. |
| 2 | Middleware | Authentication and validation check the student's identity, required fields and any optional photo. Invalid input returns `400 Bad Request` without inserting a report. |
| 3 | Controller | The report controller receives the validated request, coordinates optional photo storage and calls the relevant models. |
| 4 | Model | The model prepares parameterized SQL to insert the report, initial status and staff notification in one transaction. |
| 5 | Database | PostgreSQL stores the records, enforces constraints and commits the transaction. |
| 6 | Controller | The API returns `201 Created` with the tracking code and initial status, `Reported`, only after the transaction succeeds. |

A photo is not required for a report. If an uploaded photo is stored but the database transaction fails, the backend must clean up the unlinked file. Staff can then see the new report in their dashboard, and the student can check the status using the tracking code.

### 5.3 Privacy and access

The PRD requires login for the student and staff sections but also states in S5 that tracking a report should not require an account. Our proposed interpretation is that students log in to submit reports, staff log in to manage them, and a separate public tracking page permits status-only lookups. It will not expose matric numbers, room numbers, descriptions or photos.

Tracking codes will be randomly generated with at least 128 bits of entropy, stored as unique digests and excluded from application logs. A rate limit will reduce repeated guessing attempts. The code can be submitted in a request body rather than a URL, so it does not appear in ordinary URL logs. Staff access to full reports will be restricted to authorised accounts; private photo access must also pass a permission check. The university still needs to agree on staff access rules and data retention before a real deployment.

## 6. ADR-002: Use PostgreSQL as the database

**Status:** Proposed  
**Decision owner:** Team Member 2

### Context

Reports in ResponsePoint are connected to students, halls, staff actions, status changes and notifications. For example, when a student reports a leaking pipe, the report must be linked to the student's account and have a tracking code. Staff must be able to update its status without losing the original report or its history. The PRD also identifies timestamps as necessary for measuring how long reports remain open.

Our Week 4 PRD originally specified MySQL and PHP for database linking, with Node.js for application logic. For Week 5, the assignment asks for a PostgreSQL ADR. We therefore propose PostgreSQL and a direct Node.js database connection using a driver such as `pg`. This is a revision to the original technical approach, not a claim that the migration has already happened.

### Decision

Use PostgreSQL as the relational database for the MVP, hosted as a managed service. Access it only through the backend model layer. Use primary keys, foreign keys, unique constraints, transactions and migrations to keep the data consistent. The report status will be restricted to the four values in the PRD: Reported, Seen, In progress and Resolved.

The following is an initial logical data model, not a final implemented schema.

| Table | Main fields and purpose |
| --- | --- |
| `users` | `id`, `identity_provider_id`, `role`, `matric_number` (students only); identifies students and authorised staff. |
| `reports` | `id`, `student_id`, `hall`, `room_number`, `fault_type`, `description`, `unsafe`, `tracking_code_digest`, `status`, `created_at`, `updated_at`, `resolved_at`; stores the original complaint and current status. |
| `attachments` | `id`, `report_id`, `storage_key`; links an optional private photo to its report (at most one per report in the MVP). |
| `status_history` | `id`, `report_id`, `changed_by`, `old_status`, `new_status`, `changed_at`; records staff actions and when status changes occur. |
| `notifications` | `id`, `report_id`, `created_at`; records new-report events for the staff notification section. |

The report, initial state and notification should be saved in one transaction; staff status updates and their history entries should also commit together. A unique tracking-code digest prevents duplicate codes, and indexes on status, hall, unsafe flag and creation time support staff filtering. Status lookups will read current committed data; staff pages can refresh or poll for new notifications without introducing a separate messaging service.

### Alternatives considered

| Alternative | Reason for not selecting it |
| --- | --- |
| MySQL | A valid relational database and the original PRD choice. It can meet the MVP needs. PostgreSQL is proposed instead to align with the Week 5 exercise and support the same relational design and constraints. |
| MongoDB | Flexible documents are useful when structures vary greatly, but ResponsePoint has defined relationships among users, reports and history. A relational model is a more direct fit. |
| Cloud Firestore | A managed document database could reduce infrastructure work, but relational queries and reporting would require a different data model and possibly duplicated data. |

### Consequences

PostgreSQL gives us a clear way to preserve the link between a report and its status history. It also supports future analysis, such as finding the average time between submission and resolution for a particular hall. These are advantages tied to the PRD rather than to the popularity of the database.

The trade-off is that we must learn the PostgreSQL tooling if unfamiliar, write schema migrations, configure connections and verify backups and recovery. Managed hosting also introduces ongoing costs and dependence on a provider. Keeping database logic in the model layer reduces coupling, although changing databases later would still require work.

### Review trigger

Revisit the decision if managed database costs become unsustainable, performance remains inadequate after query and index improvements, or university infrastructure policy requires a different database. Record any replacement in a new ADR rather than silently changing this one.

## 7. Technology selection

Node.js and Express fit the JavaScript frontend already proposed in the PRD and allow both sides of the application to use the same language. Express leaves the project structure largely to us, so we will enforce the routes, middleware, controller and model separation ourselves. Django would provide more built-in functionality, including an administrative interface, but would introduce a different language. Spring Boot is another structured option, though its setup is less attractive for this small MVP. The team's actual experience with these tools should be confirmed before implementation.

The database, hosting and storage choices are based on requirement fit, maintenance effort, cost, security, reliability and the risk of depending too heavily on one provider. These considerations matter more than choosing a technology simply because it is popular.

## 8. Build vs buy

In this table, buying means using a managed or established service, including a suitable free tier if one is available. It does not mean that a paid subscription has already been purchased.

| Capability | Decision | Reason |
| --- | --- | --- |
| Report submission and validation | Build | The hall fault form and reporting rules are specific to ResponsePoint (S1, S3). |
| Tracking and status management | Build | Tracking codes, the four statuses and staff updates are central to the product (S4, S5, T3). |
| Staff dashboard and notifications | Build | Staff need reports and unsafe alerts presented in a way that matches the university's workflow (T1, T2). In-app notifications are enough for the MVP. |
| Authentication | Buy / use a managed identity service | Password handling and identity verification are security-sensitive. We still build our own role and authorisation checks. |
| Photo storage | Buy / use managed private object storage | Avoid maintaining our own file server; private access and upload checks protect students' images (S2). |
| API hosting | Buy / use a managed platform | Reduces deployment and server maintenance work for a two-person team. |
| PostgreSQL hosting | Buy / use a managed database | Reduces database infrastructure maintenance, while we retain responsibility for schema, access and recovery checks. |
| Email or SMS | Defer | The PRD only requires an in-app staff notification section. If external alerts are needed later, use a specialised delivery provider. |

Automatic officer assignment, appointments, and complaint categories beyond hall faults remain outside the MVP. Payment processing is not a ResponsePoint requirement.

## 9. Hosting and deployment plan

A student should be able to report a faulty socket at night even when neither developer has a laptop running. That is why local development alone is not enough. We propose deploying the Express application on a managed platform with a managed PostgreSQL database and private object storage. Render is one candidate mentioned in the lecture; the final provider and database region depend on availability, cost, university approval and data protection needs.

| Hosting option | Assessment for ResponsePoint |
| --- | --- |
| Managed platform | One application deployment, less server administration and a straightforward GitHub-based workflow. Preferred for the MVP. |
| Virtual private server | More control, but the team would have to manage operating system updates, network configuration, security and recovery. |
| Serverless | Can scale individual functions, but adds runtime and database connection considerations that are unnecessary for this initial design. |

### Deployment steps

1. Keep the code and architecture documentation in the GitHub repository. Exclude `.env`, credentials and student data from version control.
2. Connect the repository to the selected managed platform and configure the application build and start commands. The Express application can serve the frontend files and the API from one deployment.
3. Provision a managed PostgreSQL database and configure `DATABASE_URL` as a secret environment variable. Configure identity and private storage credentials in the same way.
4. Apply versioned database migrations, then start the application using the platform's assigned port. Enable HTTPS and restrict database connectivity to the backend where supported.
5. Test with synthetic reports: submit a fault, copy its code, check its status, confirm staff see unsafe reports, update the status and confirm the tracking page reflects the change. Also test unauthorised requests and invalid codes.
6. Configure health checks, error monitoring and backups; verify that a backup can be restored. Avoid logging complaint contents, photos, matric numbers or tracking codes.

Before launching, verify the selected provider's current plan limits, sleeping or cold-start behaviour, backup options, storage costs and region. No hosting account or paid plan has been confirmed. If an inexpensive plan cannot meet ResponsePoint's availability requirements, the university will need to approve an appropriate plan before live use.

Reconsider the hosting arrangement if costs rise beyond the approved budget, availability is consistently poor, or the university requires infrastructure under its own control.

## 10. Joint review and sources

The architecture addresses S1–S5 and T1–T3 in the PRD. The Level 1 and Level 2 diagrams show the same users and external services; the container diagram adds the backend and data store. Both ADRs record their context, selected approach, alternatives, trade-offs and review triggers.

Before implementation, both members should confirm the proposed change from MySQL/PHP to PostgreSQL with Node.js, the interpretation of account-free status tracking, the team's technology skills and the choice of managed service providers. Staff access rules, hosting costs and data retention also require university approval before the system handles real student information. These are proposed design decisions, not evidence of an implemented or deployed application.

**Sources:**

- ResponsePoint, Week 4 `PRD.md`: Overview; MVP scope; Functional requirements S1–S5 and T1–T3; Non-functional requirements; Data and technical approach.
- BU-209 Backend Engineering, Week 5, *From what to how* (`BU-209_Week_5_Campus_Connect_Architecture_20_slides.pptx`): slides 3–11 (architecture and diagrams), 12–18 (technology, hosting and build vs buy), 19–20 (ADRs and team assignment).
