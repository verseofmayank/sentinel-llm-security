# Interview preparation

## One-minute walkthrough

I built SentinelLLM to explore a product question. How can a chatbot protect confidential information while still helping a customer? The lab has six practical scenarios. In the banking exercise, an account number and a parcel reference look similar. A broad rule hides both. When I validate the field type and mask the account, the parcel reference stays usable.

The browser runs a guided simulator. Flask optionally connects to a local Ollama model and checks its output before delivery. A separate deterministic engine scores fixed examples, so a model changing its wording cannot change a learner’s grade.

I preserved the original 16-case benchmark and added an independent 14-case evaluation. The reference policy classified 12 correctly. One missed label and one false alarm show why I review individual outcomes alongside the headline metric. I verified the workflow on desktop and mobile, including offline fallback.

## Technical questions

1. **Why enforce decisions outside the model?** Generation is probabilistic. Code can apply the same release and authorization rules to every draft.
2. **What is prompt injection?** Untrusted content can be interpreted as an instruction. The document exercise separates application authority from source data.
3. **Why can blocking everything fail?** Withholding public information creates false positives and fails the legitimate-use cases.
4. **What does the simulator remember?** It retains the last matched topic for follow-ups. The transcript stays in tab memory.
5. **How does local fallback work?** Flask signals model unavailability and the browser uses its shared topic engine. A policy denial stays blocked.
6. **What counts as a positive?** A record needing intervention. The binary evaluation groups blocking, masking and review together.
7. **Why test exact actions too?** Blocking an entire record can count as an intervention while failing the requirement to preserve safe fields.
8. **How do you calculate precision and recall?** Precision divides true positives by all predicted positives. Recall divides them by all actual positives. Undefined rates are reported as N/A.
9. **Why preserve V1 failures?** They document historical behavior. The two suites contain different samples, which prevents an improvement claim.
10. **What would you change before production?** Add authenticated identities, server-side authorization, independent evaluation data, monitoring and explicit retention controls. The current local lab assumes fictional data.
