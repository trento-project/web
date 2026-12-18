# `Trento.Checks.TargetSettings`
[🔗](https://github.com/trento-project/web/blob/main/lib/trento/checks/target_settings.ex#L4)

The checks frequency settings of a host or cluster, used instead of the global ones.

# `t`

```elixir
@type t() :: %Trento.Checks.TargetSettings{
  __meta__: term(),
  enabled: term(),
  frequency: term(),
  inserted_at: term(),
  target_id: term(),
  target_type: term(),
  updated_at: term()
}
```

# `changeset`

```elixir
@spec changeset(t() | Ecto.Changeset.t(), map()) :: Ecto.Changeset.t()
```

---

*Consult [api-reference.md](api-reference.md) for complete listing*
