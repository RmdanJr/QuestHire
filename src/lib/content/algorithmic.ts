import type { TopicDef } from "@/lib/game/types";
import { mc, scroll } from "./helpers";

export const algorithmicTopics: TopicDef[] = [
  {
    id: "algo-hashing",
    type: "algorithmic",
    kind: "quiz",
    name: "Arrays and Hash Maps",
    blurb: "Trade memory for time with hash maps and two pointers.",
    keywords: ["algorithm", "data structure", "array", "hash", "string", "leetcode", "coding"],
    lore: [
      scroll(1, "Hash map lookup", "A hash map gives average O(1) lookup. Use it to remember what you have seen."),
      scroll(2, "Two pointers", "On sorted arrays, move two pointers inward to find pairs in O(n)."),
      scroll(3, "Sliding window", "Keep a window and a running state. Grow the right edge, shrink the left when invalid."),
    ],
    questions: [
      mc("ah-1", 1, "Average time for a hash map lookup?", "O(1)", ["O(n)", "O(log n)", "O(n log n)"], "Hashing jumps to a bucket."),
      mc("ah-2", 1, "Best structure to check 'seen before' quickly?", "Hash set", ["Array scan", "Linked list", "Stack"], "Sets give constant-time membership."),
      mc("ah-3", 2, "Two Sum on an unsorted array in O(n) uses:", "A hash map of value to index", ["Nested loops", "Sorting only", "Recursion"], "Store complement lookups as you go."),
      mc("ah-4", 2, "Two pointers fits best when the array is:", "Sorted", ["Random", "Empty", "A tree"], "Order lets you decide which pointer to move."),
      mc("ah-5", 3, "Longest substring without repeating chars is best solved with:", "A sliding window and a set or map", ["Brute-force all substrings in O(n^3)", "Sorting the string", "Binary search"], "A window with a last-seen map gives O(n)."),
      mc("ah-6", 3, "Group anagrams efficiently by:", "Using a sorted-string or count signature as the key", ["Comparing every pair", "Reversing strings", "Hashing length only"], "Same signature means same group."),
    ],
  },
  {
    id: "algo-complexity",
    type: "algorithmic",
    kind: "quiz",
    name: "Complexity and Patterns",
    blurb: "Analyse Big O and choose the right pattern.",
    keywords: ["complexity", "optimi", "performance", "recursion", "tree", "graph", "dynamic"],
    lore: [
      scroll(1, "Count the loops", "One loop is O(n), nested loops O(n^2). Halving each step is O(log n)."),
      scroll(2, "Space counts too", "Say your extra memory. A hash map adds O(n) space for faster time."),
      scroll(3, "Pick a pattern", "Sorted? binary search. Pairs? hash or two pointers. Tree? DFS or BFS. Overlapping subproblems? DP."),
    ],
    questions: [
      mc("ac-1", 1, "Binary search on a sorted array is:", "O(log n)", ["O(n)", "O(1)", "O(n^2)"], "Halves the range each step."),
      mc("ac-2", 1, "Two nested loops over n items is:", "O(n^2)", ["O(n)", "O(log n)", "O(1)"], "n times n."),
      mc("ac-3", 2, "BFS is typically used to:", "Find shortest paths in unweighted graphs", ["Sort arrays", "Compute hashes", "Balance trees"], "Level-by-level exploration."),
      mc("ac-4", 2, "Recursion on a tree of height h uses stack space:", "O(h)", ["O(1) always", "O(n^2)", "O(2^n)"], "Depth of the call stack."),
      mc("ac-5", 3, "Dynamic programming applies when:", "There are overlapping subproblems and optimal substructure", ["Data is sorted", "Input is small", "Graph has cycles"], "Memoise repeated work."),
      mc("ac-6", 3, "Which sort is O(n log n) worst case?", "Merge sort", ["Bubble sort", "Naive quick sort", "Insertion sort"], "Merge sort splits evenly always."),
    ],
  },
  {
    id: "algo-duel",
    type: "algorithmic",
    kind: "code",
    name: "The Code Duel",
    blurb: "Solve real problems against hidden tests.",
    keywords: ["python", "javascript", "typescript", "java", "implementation", "coding"],
    lore: [
      scroll(1, "Restate and test", "Restate the problem, walk through the sample, then write code."),
      scroll(2, "Edge cases", "Empty input, one element, duplicates and large values."),
      scroll(3, "Explain as you go", "Say the complexity and why before you finish."),
    ],
    questions: [
      mc("ad-1", 1, "Before coding, you should:", "Restate the problem and confirm examples", ["Start typing immediately", "Ask for the answer", "Skip edge cases"], "Alignment prevents wasted work."),
      mc("ad-2", 2, "Which edge case matters for most array problems?", "Empty or single-element input", ["Very long names", "Unicode", "Time zones"], "Boundaries break naive loops."),
      mc("ad-3", 2, "Your solution passes samples but fails hidden tests. First check:", "Edge cases and constraints", ["The editor", "The font", "Your internet"], "Hidden tests probe boundaries."),
      mc("ad-4", 3, "After solving, what adds the most value?", "State time and space complexity and discuss improvements", ["Say nothing", "Rewrite from scratch", "Hide the code"], "Analysis completes the answer."),
    ],
  },
];
