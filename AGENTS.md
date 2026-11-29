# Project guidance

Follow the [project conventions](.ai/guidelines/project.md). Start every UI change in the
[TimeReport Figma file](https://www.figma.com/design/KpKv5XyY4IdFjW63GlbyRi/TimeReport) before editing
the application code.

Start each new task on its own branch and work through a pull request. Follow the
[pull request workflow](.ai/guidelines/project.md#pull-request-workflow) for opening and merging it.

Use subagents in parallel when a task has independent parts that can be completed faster that way.
Give each subagent a clear scope, avoid overlapping edits, and verify the combined result before
marking the pull request ready for review.
