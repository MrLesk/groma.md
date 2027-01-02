defmodule Tool.Copies do
  def first(items, limit) when limit > 0 do
    kept = Enum.filter(items, fn {name, size} -> size < limit and name != nil end)

    case kept do
      [] -> :none
      other -> length(other)
    end
  end

  def first(_items, _limit), do: :none

  # `first` under another name, with every variable renamed.
  def second(rows, bound) when bound > 0 do
    found = Enum.filter(rows, fn {label, bytes} -> bytes < bound and label != nil end)

    case found do
      [] -> :none
      rest -> length(rest)
    end
  end

  def second(_rows, _bound), do: :none

  # `first` with another function called.
  def different(items, limit) when limit > 0 do
    kept = Enum.reject(items, fn {name, size} -> size < limit and name != nil end)

    case kept do
      [] -> :none
      other -> length(other)
    end
  end

  def different(_items, _limit), do: :none

  # `first` matching another pattern in its second clause.
  def other_clause(items, limit) when limit > 0 do
    kept = Enum.filter(items, fn {name, size} -> size < limit and name != nil end)

    case kept do
      [] -> :none
      other -> length(other)
    end
  end

  def other_clause([], _limit), do: :none

  # The pattern of `fn` declares its own `limit`.
  def declared(items, limit), do: Enum.filter(items, fn {limit, size} -> size < limit end)

  def declared_again(rows, _bound), do: Enum.filter(rows, fn {edge, bytes} -> bytes < edge end)

  # `^limit` reads the parameter.
  def pinned(items, limit), do: Enum.map(items, fn {^limit, size} -> size end)

  def pinned_again(rows, bound), do: Enum.map(rows, fn {^bound, bytes} -> bytes end)

  def pinned_other(items, _limit), do: Enum.map(items, fn {^items, size} -> size end)

  # The size after `::` and the timeout after `after` read a parameter; `binary` is a type.
  def framed(data, size, _wait) do
    receive do
      <<head::binary-size(size), _rest::binary>> -> {data, head}
    after
      size -> :timeout
    end
  end

  def framed_size(data, size, wait) do
    receive do
      <<head::binary-size(wait), _rest::binary>> -> {data, head}
    after
      size -> :timeout
    end
  end

  def framed_timeout(data, size, wait) do
    receive do
      <<head::binary-size(size), _rest::binary>> -> {data, head}
    after
      wait -> :timeout
    end
  end

  def framed_bits(data, size, _wait) do
    receive do
      <<head::binary-size(size), _rest::bits>> -> {data, head}
    after
      size -> :timeout
    end
  end

  def store(order, user), do: authorize(order, user) |> normalize |> save
  def store_again(item, actor), do: authorize(item, actor) |> normalize |> save
  def remove(order, user), do: authorize(order, user) |> normalize |> delete

  defdelegate count(items), to: Enum
end
