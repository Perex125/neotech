# ResponsePoint: Container Diagram

This zooms into the ResponsePoint and shows the main runnable and storage parts, using the technology stack in the PRD (HTML/CSS/JavaScript, Node.js, PHP, MySQL).

```mermaid
C4Container
    title Container diagram for ResponsePoint (MVP)

    Person(student, "Student", "Reports hall faults and tracks them")
    Person(staff, "Staff", "Receives reports and updates status")

    System_Boundary(rp, "ResponsePoint") {
        Container(studentUI, "Student Section", "HTML, CSS, JavaScript", "Report form, tracking code screen and status page")
        Container(staffUI, "Staff Section", "HTML, CSS, JavaScript", "Report list, notification section and status controls")
        Container(app, "Application Server", "Node.js", "Logins, validation, tracking codes, status rules and notifications")
        Container(dbLink, "Database Connector", "PHP", "Connects the application to the database")
        ContainerDb(db, "Database", "MySQL", "Reports, logins, status history and timestamps")
        ContainerDb(photos, "Photo Storage", "Server file storage (assumed)", "Optional report photos")
    }

    Rel(student, studentUI, "Files reports and checks status", "Browser")
    Rel(staff, staffUI, "Reviews reports and updates status", "Browser")
    Rel(studentUI, app, "Submits reports, looks up status by tracking code", "JSON, HTTPS")
    Rel(staffUI, app, "Fetches reports and notifications, changes status", "JSON, HTTPS")
    Rel(app, dbLink, "Asks to read and write report data")
    Rel(dbLink, db, "Reads and writes", "SQL")
    Rel(app, photos, "Saves and serves photos")

    UpdateLayoutConfig($c4ShapeInRow="2", $c4BoundaryInRow="1")
```

## Containers

| Container | Technology | Responsibility | PRD reference |
| --------- | ---------- | -------------- | ------------- |
| Student Section | HTML, CSS, JavaScript | Report form (hall, room, matric number, fault type, description, optional photo, unsafe checkbox), tracking code display with easy copy, and a status page that takes a code | S1 to S5 |
| Staff Section | HTML, CSS, JavaScript | List of all reports with unsafe ones standing out, notification section, and controls to set Seen, In progress or Resolved | T1 to T3 |
| Application Server | Node.js | Login for both sections, field validation (all five required), tracking code generation, status rules (new reports start as Reported), notifications for staff, privacy rules (a report is visible only to the code holder and authorised staff) | S1, S4, T2, T3, privacy and security requirements |
| Database Connector | PHP | Sits between the application and MySQL | Data and technical approach |
| Database | MySQL | Reports, logins, status history, and the timestamps that make "average days open" possible | Data and technical approach |
| Photo Storage | Server file storage (assumed) | Holds optional photos, protected like the rest of the stored data | S2, security requirement |

## Relationships

| From | To | What | Protocol |
| ---- | -- | ---- | -------- |
| Student Section | Application Server | Submit report, look up status by tracking code | JSON over HTTPS |
| Staff Section | Application Server | Fetch reports and notifications, update status | JSON over HTTPS |
| Application Server | Database Connector | Read and write report data | Not specified in the PRD |
| Database Connector | Database | Store and fetch rows | SQL |
| Application Server | Photo Storage | Save and serve photos | File access |

## Assumptions and open points

- **Two sections, one deployment.** One web app built as two sections is the idea. They are drawn as two containers for clarity and can be served together by the same Node.js server, in which case they merge into one container.
- **Node.js plus PHP.** ResponsePoint uses both, so the diagram shows the Node.js application calling a PHP connector, which then talks to MySQL. That adds a second runtime and an extra hop. Node.js can talk to MySQL directly.
- **Notifications** are an in-app section for staff, so no email or SMS container is needed in the MVP.
- **Login** covers both sections, while the tracking-code status check needs no account (S5).
