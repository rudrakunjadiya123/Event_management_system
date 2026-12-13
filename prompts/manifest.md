# AI session inventory

This inventory tracks the authentic exports required by the assessment.

| Tool | Assessment conversation | Export status |
| --- | --- | --- |
| ChatGPT | Planning conversation that produced the technical instructions in `AGENTS.md` | Owner export required |
| Codex | Main assessment implementation chat | User-facing export pending after the final implementation turn |
| Codex | Frontend sub-agent conversation | User-facing export pending |
| Codex | Delivery documentation and configuration sub-agent conversation | User-facing export pending |
| Codex | Playwright and screenshot sub-agent conversation | User-facing export pending |

The UI/UX redesign continued in the same main assessment chat and resumed the existing frontend, delivery and Playwright sub-agent conversations. Export them through the end of the redesign. The desktop tool supplies paginated chat previews, while the assessment calls for the full native conversations. No partial previews have been copied into this folder.

The prioritized follow-up audit and selected development work also continued in the main assessment chat. Include those turns in the native export. The generated follow-up prompt collection and the execution evidence live in `docs/follow-up-prompts.md` and `test-reports/verification.md`.

| Local Codex conversation | Session ID for terminal resume |
| --- | --- |
| Main | `01a2690a-f475-7a11-930c-dbcdf88c1cff` |
| Frontend | `01a2690e-aadb-7242-a1ea-e284ad584b1a` |
| Delivery | `01a2690e-ef84-7783-aee3-3d2755eb0b83` |
| Playwright | `01a2690f-16df-77b0-90a3-28978314be95` |

## Export after the work ends

Open each finished assessment chat in Codex and use the native full-conversation export. In the Codex terminal interface, resume with `codex resume --include-non-interactive <session-id>` and use `/export <filename>.md` once the conversation has no active turn. Save the four Codex transcripts separately. The Windows pseudo-terminal probe did not expose the interactive export command. [Codex export command](https://learn.chatgpt.com/docs/developer-commands#export-a-conversation-with-export)

For the ChatGPT planning conversation, use the account export if it is available. Retain the assessment conversation and original export format. ChatGPT account exports can also contain unrelated account data, so keep the downloaded archive private. [ChatGPT export instructions](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data)

Codex retains internal rollout records on the host. They include runtime metadata outside the user-facing conversation. The PDF permits redacting credentials, personal information and local file paths from the conversation exports.

The main Codex conversation contains deployment credentials supplied during the assessment. Rotate those credentials and review the exports for the connection strings, password and comparable secrets before committing them. Keep any public sharing or bundle upload under the owner's control.
