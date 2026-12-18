# `Trento.Checks.Events`
[🔗](https://github.com/trento-project/web/blob/main/lib/trento/checks/events.ex#L4)

Behaviour and dispatcher for the events of the periodic checks executions.

The default implementation is `Trento.Infrastructure.Checks.PubSubEvents`.

# `broadcast_execution_requested`

```elixir
@callback broadcast_execution_requested(
  Trento.Checks.Enums.TargetType.t(),
  String.t(),
  DateTime.t()
) :: :ok
```

Publishes that the checks of a target were requested periodically.

# `subscribe`

```elixir
@callback subscribe() :: :ok | {:error, term()}
```

Subscribes the calling process to the events of the periodic checks executions.

# `broadcast_execution_requested`

# `subscribe`

---

*Consult [api-reference.md](api-reference.md) for complete listing*
