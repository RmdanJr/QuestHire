# Judge0 on EC2 and CodeRunner: requirements

> Roadmap task: Judge0 on EC2 and CodeRunner. Workflow: design-first. Created by hand to match the roadmap numbering, not in the Kiro spec UI.
> Status: Client and harness built with mocks. Code currently runs in a browser Web Worker. EC2 is open and costs money.

## Requirements

1. THE SYSTEM SHALL run code through a `CodeRunner` interface with a Judge0 implementation and a Web Worker fallback.
2. THE SYSTEM SHALL report run, compile error, timeout and memory limit results consistently.
3. THE SYSTEM SHALL state the monthly cost before the EC2 instance is created and SHALL stop the instance when idle.
4. THE Judge0 endpoint SHALL sit behind HTTPS with an auth token and rate limits.
