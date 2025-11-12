const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

/**
 * Union-Find (Disjoint Set) for merging likes (must-sit-together)
 */
class UnionFind {
  constructor(n) {
    this.p = Array.from({ length: n }, (_, i) => i);
  }
  find(x) {
    if (this.p[x] === x) return x;
    this.p[x] = this.find(this.p[x]);
    return this.p[x];
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) return;
    this.p[rb] = ra;
  }
}

/**
 * Seating arrangement algorithm:
 * - Merge likes -> groups
 * - Build incompatibilities between groups based on dislikes
 * - Sort groups by size desc and try to assign to tables with backtracking
 */
function arrange({ names, likes, dislikes, tableCount, tableSize }) {
  const n = names.length;
  // map name -> index
  const idx = {};
  names.forEach((name, i) => idx[name] = i);

  // union-finds for likes
  const uf = new UnionFind(n);
  for (const [a, b] of likes) {
    if (idx[a] == null || idx[b] == null) continue;
    uf.union(idx[a], idx[b]);
  }

  // build groups
  const groupsMap = new Map();
  for (let i = 0; i < n; i++) {
    const r = uf.find(i);
    if (!groupsMap.has(r)) groupsMap.set(r, []);
    groupsMap.get(r).push(names[i]);
  }
  const groups = Array.from(groupsMap.values());

  // group index mapping (name -> groupIndex)
  const nameToGroup = {};
  groups.forEach((g, gi) => {
    for (const nm of g) nameToGroup[nm] = gi;
  });

  // build incompatibility set between groups due to dislikes
  const incompatible = Array.from({ length: groups.length }, () => new Set());
  for (const [a, b] of dislikes) {
    if (nameToGroup[a] == null || nameToGroup[b] == null) continue;
    const ga = nameToGroup[a], gb = nameToGroup[b];
    if (ga === gb) {
      // conflict inside group: impossible constraint
      // represent by marking group incompatible with itself
      incompatible[ga].add(ga);
    } else {
      incompatible[ga].add(gb);
      incompatible[gb].add(ga);
    }
  }

  // Decide tables: determine capacities
  const totalPeople = n;
  let capacities = [];
  if (tableCount == null && tableSize == null) {
    // defaults: For exactly 100 names default 10x10, otherwise default tableSize=10
    if (totalPeople === 100) {
      tableCount = 10;
      tableSize = 10;
    } else {
      tableSize = 10;
      tableCount = Math.ceil(totalPeople / tableSize);
    }
  }
  if (tableSize != null) {
    tableCount = Math.ceil(totalPeople / tableSize);
    // capacities: fill with tableSize, last gets remainder
    for (let i = 0; i < tableCount; i++) capacities.push(tableSize);
    const remainder = tableCount * tableSize - totalPeople;
    if (remainder > 0) capacities[tableCount - 1] -= remainder;
  } else {
    // tableCount is specified
    // produce balanced capacities
    const base = Math.floor(totalPeople / tableCount);
    let extra = totalPeople % tableCount;
    for (let i = 0; i < tableCount; i++) {
      capacities.push(base + (extra > 0 ? 1 : 0));
      if (extra > 0) extra--;
    }
  }

  // table objects
  const tables = capacities.map(cap => ({
    cap,
    members: [], // list of group indices
    usedSeats: 0
  }));

  // group sizes
  const groupSizes = groups.map(g => g.length);

  // quick check: any group larger than max table capacity -> impossible to place
  const maxCap = Math.max(...capacities);
  const impossibleGroups = [];
  for (let i = 0; i < groups.length; i++) {
    if (groupSizes[i] > maxCap) impossibleGroups.push({ group: groups[i], size: groupSizes[i] });
  }
  if (impossibleGroups.length > 0) {
    return {
      success: false,
      message: 'One or more groups are larger than any table capacity',
      impossibleGroups,
      tables: [],
      unplacedGroups: groups
    };
  }

  // sort groups by size desc to try to fit big groups first
  const order = Array.from({ length: groups.length }, (_, i) => i)
    .sort((a, b) => groupSizes[b] - groupSizes[a]);

  // Attempt to assign groups to tables using backtracking
  const assignment = Array(groups.length).fill(-1);

  const startTime = Date.now();
  const timeLimitMs = 5000; // 5 seconds limit

  function canPlaceGroupOnTable(gi, ti) {
    if (tables[ti].cap - tables[ti].usedSeats < groupSizes[gi]) return false;
    // check incompatibilities: group gi must not be incompatible with any group already on table ti
    for (const gj of tables[ti].members) {
      if (incompatible[gi].has(gj) || incompatible[gj].has(gi)) return false;
    }
    // also check if group itself is incompatible with itself
    if (incompatible[gi].has(gi)) return false;
    return true;
  }

  let solved = false;

  function dfs(pos) {
    if (Date.now() - startTime > timeLimitMs) return false; // timeout
    if (pos === order.length) {
      solved = true;
      return true;
    }
    const gi = order[pos];
    // try all tables
    for (let ti = 0; ti < tables.length; ti++) {
      if (!canPlaceGroupOnTable(gi, ti)) continue;
      // place
      tables[ti].members.push(gi);
      tables[ti].usedSeats += groupSizes[gi];
      assignment[gi] = ti;
      if (dfs(pos + 1)) return true;
      // backtrack
      tables[ti].members.pop();
      tables[ti].usedSeats -= groupSizes[gi];
      assignment[gi] = -1;
    }
    return false;
  }

  dfs(0);

  const resultTables = tables.map(t => {
    // expand groups to individual names
    const namesHere = [];
    for (const gi of t.members) {
      namesHere.push(...groups[gi]);
    }
    return {
      capacity: t.cap,
      seatsUsed: t.usedSeats,
      names: namesHere
    };
  });

  const unplacedGroups = [];
  if (!solved) {
    // collect groups that weren't placed
    for (let i = 0; i < groups.length; i++) {
      if (assignment[i] === -1) unplacedGroups.push(groups[i]);
    }
  }

  return {
    success: solved,
    tableCount: tables.length,
    capacities,
    tables: resultTables,
    unplacedGroups,
    message: solved ? 'Arrangement found' : 'Could not find a perfect arrangement within time limit'
  };
}

app.post('/api/arrange', (req, res) => {
  try {
    const payload = req.body || {};
    const names = (payload.names || []).map(s => String(s).trim()).filter(Boolean);
    // likes and dislikes: arrays of pairs [name1, name2]
    const likes = (payload.likes || []).map(pair => [String(pair[0]).trim(), String(pair[1]).trim()]);
    const dislikes = (payload.dislikes || []).map(pair => [String(pair[0]).trim(), String(pair[1]).trim()]);
    const tableCount = payload.tableCount == null ? null : Number(payload.tableCount);
    const tableSize = payload.tableSize == null ? null : Number(payload.tableSize);

    const result = arrange({ names, likes, dislikes, tableCount, tableSize });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error', error: String(err) });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});