# events

Live updates: tells the open pages that something changed in the database, whoever changed it (another member, another tab, the assistant, an API key), so that they load it again.

- A trigger in the database notifies a Postgres channel. A listener receives the notification, and a streamer broadcasts it as an event to the open streams which joined the channel.
- The package is a proxy: it passes the changes on and decides nothing about them. It knows nothing about HTTP either: the server owns the endpoints, the server-sent events and how long a stream stays open.
- `startEvents` (`src/start.ts`) starts all the events and returns them with a `close`. The server calls it once on start, passes the events to the API and calls `close` on shutdown.

## Architecture

Each instance of the server has one listener per Postgres channel and one streamer per kind of events, created once on start and shared by all the users. Only the streams multiply, one per open page:

```
Postgres channel ──> 1 listener ──> 1 streamer ──> stream (page A, organization 1)
                                               ├─> stream (page B, organization 1)
                                               └─> stream (page C, organization 2)
```

- **One subscription per Postgres channel**, whatever the number of users, organizations and pages. Opening a page never adds another one.
- **One emitter in the streamer.** The channel a page joins, e.g. the id of an organization, is only a key of this emitter: nothing is created for an organization, and a change only reaches the streams which joined its key.
- **A stream is light**: a listener on the emitter, removed when the page disconnects.
- **Several instances of the server** need nothing more: Postgres notifies each of them, and each one broadcasts to its own streams.

## Structure

Each kind of events extends three base classes:

- `Events` (`src/events.ts`): what the server uses, `join` and `close`. A subclass implements `_assertJoin`, which decides who can join a channel.
- `Listener` (`src/listeners/_listener.ts`): listens to one Postgres channel and validates the payloads. An invalid one is logged and skipped. A subclass implements `notify`.
- `Streamer` (`src/listeners/_streamer.ts`): broadcasts the events to the streams of a channel.

`Subscribers` (`src/listeners/_subscribers.ts`) keeps who opened each stream, so that a listener can disconnect a user from a channel.

The Postgres channels, the payloads, the event types and the interfaces the API uses live in `nullish-schema/events`.

## Rules

- **No data.** An event only tells what changed, never the data itself. The page loads it again through the API, where row-level security applies.
- **Access.** Row-level security protects the rows of a table, and a notification is not one: whoever listens to the channel receives them all. The server listens once for all the users, so `_assertJoin` checks, when a page joins, that the user can read what the channel stands for, e.g. the organization. The policies in the database decide.
- **Checked once, on purpose.** The access is checked when a page joins, not for each event: that would cost a query per open page for each change. Instead, the database notifies the deleted memberships (`membership_deletions`): `MembershipListener` broadcasts `memberships.deleted` to the organization, without telling who was removed, then disconnects the streams of the removed member.
- **No filter.** Every stream of a channel gets every event, the one which made the change included. The client decides what to do with it.

## Stream id

The server gives each stream an id, and the client sends it back in the `stream-id` header when it saves. It goes through the transaction and the trigger, and comes back in the event. The client compares the ids, since a form already loads the data again after saving. The id is `null` when the change does not come from a page, e.g. through an API key or the assistant.

## Limits

`EventsLimiter` caps the open streams, per user and in total. It counts in memory, so per instance of the server. A place is reserved before the stream opens and must be released when it ends or when the request is refused, otherwise it stays taken until it expires.

## Organizations

`OrganizationsEvents` tells the members of an organization that its data changed. The channel to join is the id of the organization, and only its members can join it.

To add a table:

1. A trigger on the table running `core.notify_organization_changes`, in its own migration (see `packages/db/AGENTS.md`). The table needs an `organization_id`.
2. The event type in `OrganizationEventTypeSchema` (`nullish-schema/events`).
3. The table and its event in `EVENT_TYPES` (`src/listeners/organizations/listener.ts`). A notification of a table without an event is logged as an error.
4. The event in `OrganizationEventsListener`, in the client.
5. The stream id in everything that writes to the table: its forms in the client, and the services and composites of the engine which write with `_withAuth` instead of `_withAuthAndStream`. Without it, the page which made the change loads its data twice.

## Tests

The tests follow the structure of `src`. Those of the streamers and of the limiter need no database. The others send real notifications through the test database.
