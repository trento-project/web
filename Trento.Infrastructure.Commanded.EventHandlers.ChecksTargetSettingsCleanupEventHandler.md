# `Trento.Infrastructure.Commanded.EventHandlers.ChecksTargetSettingsCleanupEventHandler`
[🔗](https://github.com/trento-project/web/blob/main/lib/trento/infrastructure/commanded/event_handlers/checks_target_settings_cleanup_event_handler.ex#L4)

Deletes the checks frequency settings of the deregistered hosts and clusters,
so that a restored target uses the global ones.

The settings are deleted again at restore. Only the settings stored before the event are
deleted, so that the ones saved for a restored target while this handler runs late are
kept.

The roll-up archives the events of a deregistered target at once, so a deletion missed
by a crash or a restart of this handler is never retried here:
`Trento.Infrastructure.Jobs.ChecksTargetSettingsCleaningJob` deletes those every day.

# `child_spec`

Provides a child specification to allow the event handler to be easily
supervised.

Supports the same options as `start_link/3`.

The default options supported by `GenServer.start_link/3` are also
supported, including the `:hibernate_after` option which allows the
process to go into hibernation after a period of inactivity.

### Example

    Supervisor.start_link([
      {ExampleHandler, []}
    ], strategy: :one_for_one)

# `start_link`

Start an event handler `GenServer` process linked to the current process.

## Options

  - `:application` - the Commanded application.

  - `:name` - name of the event handler used to determine its unique event
    store subscription.

  - `:concurrency` - determines how many processes are started to
    concurrently process events. The default is one process.

  - `:consistency` - one of either `:eventual` (default) or `:strong`.

  - `:start_from` - where to start the event store subscription from when
    first created (default: `:origin`).

  - :subscribe_to - which stream to subscribe to can be either `:all` to
    subscribe to all events or a named stream (default: `:all`).

  - :batch_size - controls the EventStore subscription's in-flight buffer
    size. When `batch_timeout` is also set, this is the maximum number of
    events the handler buffers before flushing. Enables `handle_batch/1`.

  - :batch_timeout - maximum milliseconds to wait for events to accumulate
    in the handler buffer before flushing. Defaults to `:infinity` (no
    buffering; events processed immediately as delivered). Requires
    `:batch_size`.

The default options supported by `GenServer.start_link/3` are supported,
including the `:hibernate_after` option which allows the process to go
into hibernation after a period of inactivity.

---

*Consult [api-reference.md](api-reference.md) for complete listing*
