# `Trento.Checks`
[🔗](https://github.com/trento-project/web/blob/main/lib/trento/checks.ex#L4)

Periodic checks executions of the hosts and clusters.

# `checks_schedule`

```elixir
@type checks_schedule() :: %{
  enabled: boolean(),
  frequency: Trento.Checks.Frequency.t() | nil,
  global: boolean(),
  next_execution_at: DateTime.t() | nil,
  due: boolean()
}
```

# `effective_settings`

```elixir
@type effective_settings() ::
  %{enabled: true, frequency: Trento.Checks.Frequency.t()}
  | %{enabled: false, frequency: Trento.Checks.Frequency.t() | nil}
```

# `delete_stale_execution_requests`

```elixir
@spec delete_stale_execution_requests(module()) :: non_neg_integer()
```

Deletes the requests of the hosts and clusters that are deregistered or removed, and
returns how many it deleted. The requests made since it started are kept, because their
target was restored in the meantime.

# `delete_stale_target_settings`

```elixir
@spec delete_stale_target_settings(module()) :: non_neg_integer()
```

Deletes the checks frequency settings of the hosts and clusters that are deregistered or
removed, and returns how many it deleted. The settings stored since it started are kept,
because their target was restored in the meantime.

# `delete_target_settings`

```elixir
@spec delete_target_settings(Trento.Checks.Enums.TargetType.t(), String.t(), [
  {:changed_before, DateTime.t()}
]) :: :ok
```

Deletes the checks frequency settings of a host or cluster, so that it uses the global ones.

## Options

  * `:changed_before` - deletes the settings only if they did not change since this time,
    keeping the ones stored afterwards

# `due?`

```elixir
@spec due?(DateTime.t() | :now | nil, DateTime.t()) :: boolean()
```

Whether the checks are due at the given time.

# `due_at`

```elixir
@spec due_at(effective_settings(), DateTime.t() | nil) :: DateTime.t() | :now | nil
```

When the checks of a target are due, given its effective settings and the time of its
last periodic request: one frequency after the minute of that request, nil when they do
not run periodically, :now when the target was never requested. Counting from the minute
keeps the cadence of a target requested late in that minute.

# `effective_settings`

```elixir
@spec effective_settings(
  Trento.Checks.TargetSettings.t() | nil,
  Trento.Settings.ChecksFrequencySettings.t()
) :: effective_settings()
```

The settings in use for a target: its own, or else the global ones.

# `get_checks_schedule`

```elixir
@spec get_checks_schedule(Trento.Checks.Enums.TargetType.t(), String.t(), module()) ::
  {:ok, checks_schedule()} | {:error, :not_found}
```

The checks schedule of a registered host or cluster: the settings in use, whether they
are the global ones, its next execution, and whether its checks are due. The next
execution is nil when the target is not checked periodically.

The checks are due when the run of the current minute requests them, but they are not
requested yet: that run starts late, or its request failed. They then run at the next
execution, or earlier when a late run starts.

# `get_target_settings`

```elixir
@spec get_target_settings(Trento.Checks.Enums.TargetType.t(), String.t()) ::
  Trento.Checks.TargetSettings.t() | nil
```

Returns the checks frequency settings of a host or cluster, or nil when it uses the global ones.

# `next_execution_at`

```elixir
@spec next_execution_at(DateTime.t() | :now | nil, DateTime.t()) :: DateTime.t() | nil
```

The next periodic execution: the first full minute, when the jobs run, at or after the
due time, or nil when the checks do not run periodically.

# `put_target_settings`

```elixir
@spec put_target_settings(Trento.Checks.Enums.TargetType.t(), String.t(), map()) ::
  {:ok, Trento.Checks.TargetSettings.t()} | {:error, Ecto.Changeset.t()}
```

Stores the checks frequency settings of a host or cluster, replacing the previous ones.

# `request_due_executions`

```elixir
@spec request_due_executions(Trento.Checks.Enums.TargetType.t(), module()) :: :ok
```

Requests a checks execution for the registered hosts, or checkable clusters, with selected
checks that are due by their effective settings: their own, or else the global ones. A
target is due when it was never requested or one frequency passed since the minute of its
last request. Targets whose effective settings are disabled are skipped. A failed request
is logged and retried at the next call.

The due decision uses the minute the job starts, on the app clock. A job starts once the app
clock reached the minute that Oban cron matched, so it does not request the checks before
the next execution shown to the users, and a job that starts late still requests the checks
that became due while it waited. The `scheduled_at` of the job is not used: Oban stamps it
with the database clock, and a database clock ahead of the app would request the checks
early.

# `subscribe_to_events`

```elixir
@spec subscribe_to_events() :: :ok | {:error, term()}
```

Subscribes the calling process to the events of the periodic checks executions, see
`Trento.Checks.Events`.

---

*Consult [api-reference.md](api-reference.md) for complete listing*
