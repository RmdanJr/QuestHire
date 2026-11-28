# Judge0 on EC2 and CodeRunner: design

> Roadmap task: Judge0 on EC2 and CodeRunner. Workflow: design-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: Client and harness built with mocks. Code currently runs in a browser Web Worker. EC2 is open and costs money.

- Existing: `src/lib/code-runner/` client and harness.
- New: Docker Compose on EC2 with the cgroup setup that Judge0 CE 1.13.1 needs (verify v1 requirement on the chosen AMI), a health check route, and an idle-stop schedule.
