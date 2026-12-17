# kohen examples

Worked examples for kohen: each one shows a small input with a sri lint problem and the exact report it produces.

## Example 1

```
$ kohen sample1.txt
kohen: digest 1: ok (sri lint)
```

Exit status: 0.

## Example 2

```
$ kohen sample2.txt
kohen: digest 2: fix (sri lint)
```

Exit status: 1.

## Example 3

```
$ kohen sample3.txt
kohen: digest 3: warn (sri lint)
```

Exit status: 1.

