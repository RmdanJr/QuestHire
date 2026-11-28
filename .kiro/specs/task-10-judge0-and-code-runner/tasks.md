# Judge0 on EC2 and CodeRunner: tasks

> Roadmap task: Judge0 on EC2 and CodeRunner. Workflow: design-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: Client and harness built with mocks. Code currently runs in a browser Web Worker. EC2 is open and costs money.

- [x] CodeRunner interface, Judge0 client, Worker fallback (mocked tests)
- [ ] Cost estimate shown to the user and approved
- [ ] EC2 with Docker Compose, cgroup fix, HTTPS, token, rate limit
- [ ] Contract tests for run, compile error, timeout, memory limit against the live host
- [ ] Health check and idle stop
