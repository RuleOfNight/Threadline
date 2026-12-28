# What continuity means

Consider one path through a sequence of revisions, with one range in its first file. At each edit choose any maximum-cardinality, order-preserving pairing of equal lines. An anchor survives that edit when all its lines are paired to consecutive new lines. A loss is permanent along that path. A different path can still survive.

## Two checks per edit

Let `P(i,j)` be the maximum number of pairs in the prefixes ending before positions `i,j`. Let `S(i,j)` count the best suffix from those positions onward. Coordinates here are zero-based. The overall optimum is `L = S(0,0)`.

A block of `k` lines beginning at `i` can move intact to `j` exactly when the blocks are equal and

```text
P(i,j) + k + S(i+k,j+k) = L
```

Joining the prefix, diagonal run and suffix constructs such a matching. Every intact matching decomposes this way. Listing possible destinations alone misses a case. One valid destination and one possible loss must still trigger a check.

A deletion of selected row `r` is possible when `P(r,j) + S(r+1,j) = L` for some `j`. An insertion between selected lines is possible when `P(r,j) + S(r,j+1) = L` for `i < r < i+k`. Without either event the selected rows must match consecutively. Insertions at the edges are harmless. `cause` records one possible break at this step. It need not be the only explanation.

At each step keep the union of all surviving start positions and a flag saying whether any path has lost the range so far. Subsequent pairings depend only on the next pair of snapshots and the current location. Merging paths with the same position loses no information needed for these four decisions. An empty set stays empty.

## Limits and tests

The two length tables use `4(m+1)(n+1)` bytes total for adjacent versions of lengths `m,n`. Row witnesses and candidate sets are linear. Each transition uses quadratic work in the worst case for similarly sized snapshots, assuming constant-cost line equality. The program caps each snapshot at 2,000 lines, the total number of snapshots at 32, UTF-16 units at two million and the combined comparison area at eight million cells. Whitespace, case and Unicode representation are significant. File moves, language semantics, branch merges and actual editor operation logs are outside the model.

The independent test enumerates every pair of equal subsequences by index subsets, keeps all longest pairings and follows the selected lines explicitly. It compares every range over binary files up to four lines for two revisions and three lines for three revisions. This checks 6,882 pairs and 13,950 triples including empty later files. Separate tests exercise repeated calls, insertions, deleted content, literal Unicode, rule substitution and invalid ranges.
