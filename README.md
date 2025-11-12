```markdown
# Table Plans AI — simple seating planner

This is a small demo web app that helps plan wedding seating:

- Paste or upload a list of guest names
- Add "likes" (must sit together) and "dislikes" (must be apart)
- Choose number of tables or target table size
- Generate an arrangement that keeps liked people together and avoids placing disliked people at the same table

Run locally:
1. npm install
2. npm start
3. Open http://localhost:3000

Notes on defaults:
- If you upload exactly 100 names and do not set table preferences, the app defaults to 10 tables with 10 people each.
- Otherwise, the default target table size is 10.

Algorithm:
- Likes are merged into groups (using union-find); each group must be assigned wholly to a table.
- Dislikes create incompatibility edges between groups.
- A greedy/backtracking search assigns groups to tables sorted by descending group size; this handles couples and friend groups efficiently for small-to-medium inputs (up to ~100 guests).
- If a group is larger than any table capacity the server reports it as impossible to place.

Next improvements:
- CSV upload and parsing
- More advanced optimization (simulated annealing/genetic algorithm) for larger problems
- Manual adjustments in the UI and save/load plans
```