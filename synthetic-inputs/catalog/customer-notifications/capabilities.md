# Customer Notifications: capabilities

## 1. Purpose

Customer Notifications sends messages to the bank's customers by e-mail, SMS and in-app
message, from approved templates, in the customer's language and through the channels the
customer has consented to. Business services say *what* happened and *to whom*; Customer
Notifications decides *how* the customer is told, renders the message, delivers it, retries
failed deliveries and keeps proof of what was sent.

## 2. Owned data

| Data | Description |
| --- | --- |
| Templates | Per notification type and language: subject, body for each channel, placeholders, version and approval state. Templates are written by the customer communications team and approved by compliance before use. |
| Notification types | The catalogue of notification types (for example `CARD_BLOCKED`, `STATEMENT_AVAILABLE`, `PAYMENT_RECEIVED`), each with its allowed channels, priority and whether it is mandatory (regulatory) or marketing. |
| Delivery records | One record per message sent: customer, type, channel, template version, rendered content hash, status (`QUEUED`, `SENT`, `DELIVERED`, `FAILED`, `SUPPRESSED`), timestamps. Kept for seven years. |
| Channel preferences (read model) | Channels and language per customer, replicated from the customer master and consent service. |

## 3. Capabilities

- **CAP-1 Send a notification.** Accept a notification request with a type, a customer
  identifier and placeholder values, and deliver it on the right channel.
- **CAP-2 Channel selection and consent.** Choose the channel from the type's allowed
  channels and the customer's preferences and consents; suppress marketing messages to
  customers who opted out, and record the suppression.
- **CAP-3 Template rendering.** Render the approved template version in the customer's
  language, with placeholders validated against the template's definition.
- **CAP-4 Delivery and retry.** Deliver through the e-mail, SMS and push gateways, retry
  transient failures and fall back to a secondary channel where the type allows it.
- **CAP-5 Quiet hours and throttling.** Hold non-urgent messages outside 08:00 to 21:00
  customer local time; limit the number of messages per customer per day.
- **CAP-6 Delivery status and proof.** Report the status of every message and keep the
  rendered content hash and template version as evidence of what was sent.

## 4. When to use

- You need to inform a retail or business customer about an event on their account, card,
  loan or contract.
- The message must respect consent, language and channel preferences, and you need proof of
  delivery.

## 5. When not to use

- **Not for internal staff or system alerts.** Notifications to employees, approval
  reminders and operational alerts go through the workplace messaging and alerting tools.
- **Not for bulk marketing campaigns.** Campaigns to customer segments are run from the
  campaign management platform, which applies its own consent and frequency rules.
- **Not for documents.** It sends short messages, not statements or contracts. Store the
  document in the Document Archive and send a notification that links to it.
- **Not for two-factor authentication codes.** One-time passwords are sent by the
  authentication service on its own dedicated SMS route.
- **Not for free-text messages.** Every message comes from an approved template.

## 6. Owner team

Customer Communications Platform team, Digital Channels.

## 7. Status

Production. API version `v1` (service release 4.2). Command topic
`notifications.notification-requests.v1`, result topic `notifications.delivery-events.v1`.
