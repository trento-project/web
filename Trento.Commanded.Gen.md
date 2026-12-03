# `Trento.Commanded.Gen`
[🔗](https://github.com/trento-project/web/blob/main/lib/trento/commanded/gen.ex#L4)

Additional behaviour callbacks for Commanded application in Trento.

# `aggregate_state`

```elixir
@callback aggregate_state(
  aggregate_module :: module(),
  aggregate_uuid :: String.t(),
  timeout :: timeout()
) ::
  struct() | nil
```

---

*Consult [api-reference.md](api-reference.md) for complete listing*
