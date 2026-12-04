// 由 tools/build_sprites.py 產生，請勿手動修改
window.SPRITES = {
 "cat": {
  "name": "貓咪",
  "file": "sprites/cat.png",
  "fw": 155,
  "fh": 124,
  "cols": 16,
  "ax": 76.2,
  "ay": 118.8,
  "res": 0.6,
  "clips": {
   "idle": {
    "mode": "pingpong",
    "fps": 10,
    "frames": [
     60,
     61,
     62,
     63,
     64,
     65,
     66
    ]
   },
   "walk": {
    "mode": "loop",
    "speed": 105,
    "frames": [
     151,
     152,
     153,
     154,
     155,
     156,
     157,
     158,
     159,
     160,
     161,
     162,
     163,
     164,
     165,
     166,
     167,
     168,
     169,
     170,
     171
    ]
   },
   "stalk": {
    "mode": "loop",
    "speed": 60,
    "frames": [
     0,
     1,
     2,
     3,
     4,
     5,
     6,
     7,
     8,
     9,
     10,
     11,
     12,
     13,
     14,
     15,
     16,
     17,
     18,
     19,
     20
    ]
   },
   "crouch": {
    "mode": "pingpong",
    "frames": [
     21,
     22,
     23,
     24,
     25,
     26,
     27,
     28,
     29,
     30,
     31
    ]
   },
   "pounce": {
    "mode": "once",
    "next": "land",
    "speed": 150,
    "frames": [
     32,
     33,
     34,
     35,
     36,
     37,
     38,
     39,
     40,
     41,
     42,
     43,
     44,
     45,
     46,
     47,
     48,
     49,
     50
    ]
   },
   "land": {
    "mode": "once",
    "next": "idle",
    "frames": [
     51,
     52,
     53,
     54,
     55,
     56,
     57,
     58,
     59
    ]
   },
   "sit": {
    "mode": "pingpong",
    "fps": 12,
    "frames": [
     67,
     68,
     69,
     70,
     71,
     72,
     73,
     74,
     75,
     76,
     77,
     78,
     79,
     80,
     81
    ]
   },
   "swat": {
    "mode": "pingpong",
    "frames": [
     82,
     83,
     84,
     85,
     86,
     87,
     88,
     89,
     90,
     91,
     92,
     93,
     94,
     95,
     96,
     97,
     98,
     99
    ]
   },
   "stretch": {
    "mode": "once",
    "next": "idle",
    "frames": [
     100,
     101,
     102,
     103,
     104,
     105,
     106,
     107,
     108,
     109,
     110,
     111,
     112,
     113,
     114,
     115,
     116
    ]
   },
   "look": {
    "mode": "once",
    "next": "idle",
    "frames": [
     117,
     118,
     119,
     120,
     121,
     122,
     123,
     124,
     125,
     126,
     127,
     128,
     129,
     130,
     131,
     132,
     133,
     134,
     135,
     136,
     137,
     138,
     139,
     140,
     141,
     142,
     143,
     144,
     145,
     146,
     147,
     148,
     149,
     150
    ]
   },
   "liedown": {
    "mode": "once",
    "next": "lie",
    "frames": [
     172,
     173,
     174,
     175,
     176,
     177,
     178,
     179,
     180,
     181,
     182,
     183,
     184,
     185,
     186,
     187
    ]
   },
   "lie": {
    "mode": "pingpong",
    "fps": 6,
    "frames": [
     188,
     189,
     190,
     191,
     192,
     193,
     194,
     195,
     196,
     197,
     198,
     199
    ]
   },
   "getup": {
    "mode": "once",
    "next": "idle",
    "frames": [
     200,
     201,
     202,
     203,
     204,
     205,
     206,
     207,
     208
    ]
   }
  },
  "palette": [
   "#d1bda4",
   "#c6ab8e",
   "#a6a6a6",
   "#bb9c67",
   "#a68d6f",
   "#5e4d45"
  ],
  "jump": "pounce",
  "play": "swat",
  "fun": [
   "stretch",
   "look"
  ],
  "flies": false
 },
 "shiba": {
  "name": "柴犬",
  "file": "sprites/shiba.png",
  "fw": 166,
  "fh": 158,
  "cols": 16,
  "ax": 82.8,
  "ay": 153.6,
  "res": 0.6,
  "clips": {
   "idle": {
    "mode": "pingpong",
    "fps": 10,
    "frames": [
     106,
     107,
     108,
     109,
     110,
     111,
     112,
     113
    ]
   },
   "walk": {
    "mode": "loop",
    "speed": 120,
    "fps": 18,
    "frames": [
     0,
     1,
     2,
     3,
     4,
     5
    ]
   },
   "run": {
    "mode": "loop",
    "speed": 260,
    "fps": 28,
    "frames": [
     0,
     1,
     2,
     3,
     4,
     5
    ]
   },
   "playbow": {
    "mode": "once",
    "next": "idle",
    "frames": [
     6,
     7,
     8,
     9,
     10,
     11,
     12,
     13,
     14
    ]
   },
   "jump": {
    "mode": "once",
    "next": "land",
    "speed": 140,
    "frames": [
     15,
     16,
     17,
     18,
     19,
     20,
     21,
     22,
     23,
     24,
     25
    ]
   },
   "land": {
    "mode": "once",
    "next": "idle",
    "frames": [
     26,
     27,
     28,
     29,
     30,
     31,
     32,
     33,
     34,
     35,
     36,
     37,
     38
    ]
   },
   "sit": {
    "mode": "pingpong",
    "fps": 10,
    "frames": [
     39,
     40,
     41,
     42,
     43,
     44,
     45,
     46,
     47,
     48,
     49,
     50,
     51
    ]
   },
   "liedown": {
    "mode": "once",
    "next": "lie",
    "frames": [
     52,
     53,
     54,
     55,
     56,
     57,
     58,
     59,
     60,
     61,
     62,
     63,
     64,
     65,
     66,
     67,
     68,
     69,
     70,
     71,
     72,
     73
    ]
   },
   "lie": {
    "mode": "pingpong",
    "fps": 8,
    "frames": [
     74,
     75,
     76,
     77,
     78,
     79,
     80,
     81,
     82,
     83,
     84,
     85,
     86,
     87,
     88
    ]
   },
   "getup": {
    "mode": "once",
    "next": "idle",
    "frames": [
     89,
     90,
     91,
     92,
     93,
     94,
     95,
     96,
     97,
     98,
     99,
     100,
     101,
     102,
     103,
     104,
     105
    ]
   }
  },
  "palette": [
   "#d1c0a8",
   "#c6ac90",
   "#a8a8a8",
   "#bb9b7c",
   "#c39e5b",
   "#a58e72",
   "#786750",
   "#64524a"
  ],
  "jump": "jump",
  "play": "playbow",
  "fun": [
   "playbow"
  ],
  "flies": false
 },
 "fox": {
  "name": "狐狸",
  "file": "sprites/fox.png",
  "fw": 178,
  "fh": 139,
  "cols": 16,
  "ax": 88.8,
  "ay": 135.0,
  "res": 0.6,
  "clips": {
   "idle": {
    "mode": "pingpong",
    "fps": 8,
    "frames": [
     0,
     1,
     2,
     3,
     4,
     5
    ]
   },
   "walk": {
    "mode": "loop",
    "speed": 90,
    "fps": 16,
    "frames": [
     6,
     7,
     8,
     9,
     10,
     11
    ]
   },
   "run": {
    "mode": "loop",
    "speed": 230,
    "fps": 30,
    "frames": [
     6,
     7,
     8,
     9,
     10,
     11
    ]
   },
   "pounce": {
    "mode": "once",
    "next": "land",
    "speed": 170,
    "frames": [
     12,
     13,
     14,
     15,
     16,
     17,
     18,
     19,
     20,
     21,
     22
    ]
   },
   "land": {
    "mode": "once",
    "next": "idle",
    "frames": [
     23,
     24,
     25,
     26,
     27,
     28,
     29,
     30,
     31,
     32,
     33
    ]
   },
   "look": {
    "mode": "pingpong",
    "fps": 10,
    "frames": [
     34,
     35,
     36,
     37,
     38,
     39,
     40,
     41,
     42,
     43,
     44,
     45
    ]
   },
   "sit": {
    "mode": "pingpong",
    "fps": 10,
    "frames": [
     46,
     47,
     48,
     49,
     50,
     51,
     52,
     53,
     54,
     55,
     56
    ]
   },
   "liedown": {
    "mode": "once",
    "next": "lie",
    "frames": [
     57,
     58,
     59,
     60,
     61,
     62,
     63,
     64,
     65,
     66,
     67,
     68,
     69,
     70,
     71,
     72,
     73,
     74,
     75,
     76,
     77,
     78,
     79
    ]
   },
   "lie": {
    "mode": "pingpong",
    "fps": 6,
    "frames": [
     80,
     81,
     82,
     83,
     84,
     85,
     86,
     87,
     88,
     89,
     90,
     91,
     92,
     93,
     94
    ]
   },
   "getup": {
    "mode": "once",
    "next": "idle",
    "frames": [
     95,
     96,
     97,
     98,
     99,
     100,
     101,
     102,
     103,
     104,
     105,
     106,
     107,
     108,
     109,
     110,
     111,
     112
    ]
   }
  },
  "palette": [
   "#d3c1aa",
   "#c6ad93",
   "#a9a9a9",
   "#b5a088",
   "#c09f6a",
   "#a79076",
   "#786857",
   "#5d4c45"
  ],
  "jump": "pounce",
  "play": "pounce",
  "fun": [
   "look"
  ],
  "flies": false
 },
 "rabbit": {
  "name": "兔子",
  "file": "sprites/rabbit.png",
  "fw": 181,
  "fh": 158,
  "cols": 16,
  "ax": 90.0,
  "ay": 154.2,
  "res": 0.6,
  "clips": {
   "idle": {
    "mode": "pingpong",
    "fps": 10,
    "frames": [
     0,
     1,
     2,
     3,
     4,
     5,
     6,
     7,
     8,
     9,
     10,
     11,
     12,
     13,
     14,
     15,
     16,
     17
    ]
   },
   "walk": {
    "mode": "loop",
    "speed": 110,
    "frames": [
     18,
     19,
     20,
     21,
     22,
     23,
     24,
     25,
     26,
     27,
     28,
     29,
     30,
     31,
     32,
     33,
     34,
     35,
     36,
     37,
     38,
     39,
     40,
     41
    ]
   },
   "run": {
    "mode": "loop",
    "speed": 220,
    "fps": 40,
    "frames": [
     18,
     19,
     20,
     21,
     22,
     23,
     24,
     25,
     26,
     27,
     28,
     29,
     30,
     31,
     32,
     33,
     34,
     35,
     36,
     37,
     38,
     39,
     40,
     41
    ]
   },
   "jump": {
    "mode": "once",
    "next": "idle",
    "speed": 120,
    "frames": [
     18,
     19,
     20,
     21,
     22,
     23,
     24,
     25,
     26,
     27,
     28,
     29,
     30,
     31,
     32,
     33,
     34,
     35,
     36,
     37,
     38,
     39,
     40,
     41
    ]
   },
   "tall": {
    "mode": "once",
    "next": "sit",
    "frames": [
     42,
     43,
     44,
     45,
     46,
     47,
     48,
     49,
     50,
     51,
     52,
     53
    ]
   },
   "sit": {
    "mode": "pingpong",
    "fps": 10,
    "frames": [
     54,
     55,
     56,
     57,
     58,
     59,
     60,
     61,
     62,
     63,
     64,
     65
    ]
   },
   "liedown": {
    "mode": "once",
    "next": "lie",
    "frames": [
     66,
     67,
     68,
     69,
     70,
     71,
     72,
     73,
     74,
     75,
     76,
     77,
     78,
     79,
     80,
     81,
     82,
     83,
     84,
     85,
     86
    ]
   },
   "lie": {
    "mode": "pingpong",
    "fps": 6,
    "frames": [
     87,
     88,
     89,
     90,
     91,
     92,
     93,
     94,
     95,
     96,
     97,
     98,
     99,
     100,
     101,
     102
    ]
   },
   "getup": {
    "mode": "once",
    "next": "idle",
    "frames": [
     103,
     104,
     105,
     106,
     107,
     108,
     109,
     110,
     111,
     112,
     113,
     114,
     115,
     116,
     117,
     118,
     119,
     120
    ]
   }
  },
  "palette": [
   "#ded2be",
   "#d0bfaa",
   "#c3af96",
   "#a99a8d",
   "#8f7e6f",
   "#7e6c5e"
  ],
  "jump": "jump",
  "play": "tall",
  "fun": [
   "tall"
  ],
  "flies": false
 },
 "penguin": {
  "name": "企鵝",
  "file": "sprites/penguin.png",
  "fw": 167,
  "fh": 142,
  "cols": 16,
  "ax": 83.39999999999999,
  "ay": 138.0,
  "res": 0.6,
  "clips": {
   "idle": {
    "mode": "pingpong",
    "fps": 8,
    "frames": [
     0,
     1,
     2,
     3,
     4,
     5
    ]
   },
   "walk": {
    "mode": "loop",
    "speed": 45,
    "fps": 14,
    "frames": [
     6,
     7,
     8,
     9,
     10,
     11,
     12,
     13
    ]
   },
   "run": {
    "mode": "pingpong",
    "speed": 200,
    "fps": 10,
    "frames": [
     24,
     25,
     26,
     27,
     28,
     29,
     30,
     31,
     32
    ]
   },
   "jump": {
    "mode": "once",
    "next": "idle",
    "speed": 60,
    "frames": [
     14,
     15,
     16,
     17,
     18,
     19,
     20,
     21,
     22,
     23
    ]
   },
   "slideup": {
    "mode": "once",
    "next": "idle",
    "frames": [
     33,
     34,
     35,
     36,
     37,
     38,
     39,
     40,
     41,
     42,
     43,
     44,
     45,
     46
    ]
   },
   "sit": {
    "mode": "pingpong",
    "fps": 8,
    "frames": [
     47,
     48,
     49,
     50,
     51,
     52,
     53,
     54,
     55,
     56,
     57
    ]
   },
   "liedown": {
    "mode": "once",
    "next": "lie",
    "frames": [
     58,
     59,
     60,
     61,
     62,
     63,
     64,
     65,
     66,
     67,
     68,
     69,
     70,
     71,
     72,
     73,
     74,
     75,
     76,
     77,
     78,
     79
    ]
   },
   "lie": {
    "mode": "pingpong",
    "fps": 6,
    "frames": [
     80,
     81,
     82,
     83,
     84,
     85,
     86,
     87,
     88,
     89,
     90,
     91,
     92,
     93,
     94
    ]
   },
   "getup": {
    "mode": "once",
    "next": "idle",
    "frames": [
     95,
     96,
     97,
     98,
     99,
     100,
     101,
     102,
     103,
     104,
     105,
     106,
     107,
     108,
     109,
     110,
     111,
     112
    ]
   }
  },
  "palette": [
   "#d3c0a7",
   "#a5a6a5",
   "#b6a587",
   "#c5a368",
   "#8b847c",
   "#a08962",
   "#7d766c",
   "#6c5a4b"
  ],
  "jump": "jump",
  "play": "jump",
  "fun": [
   "jump"
  ],
  "flies": false
 },
 "parrot": {
  "name": "鸚鵡",
  "file": "sprites/parrot.png",
  "fw": 172,
  "fh": 151,
  "cols": 16,
  "ax": 85.2,
  "ay": 147.0,
  "res": 0.6,
  "clips": {
   "idle": {
    "mode": "pingpong",
    "fps": 10,
    "frames": [
     0,
     1,
     2,
     3,
     4,
     5,
     6,
     7,
     8,
     9,
     10,
     11,
     12,
     13,
     14,
     15,
     16,
     17,
     18
    ]
   },
   "walk": {
    "mode": "loop",
    "speed": 140,
    "fps": 22,
    "fly": true,
    "frames": [
     29,
     30,
     31,
     32,
     33,
     34,
     35,
     36,
     37,
     38
    ]
   },
   "run": {
    "mode": "loop",
    "speed": 260,
    "fps": 30,
    "fly": true,
    "frames": [
     29,
     30,
     31,
     32,
     33,
     34,
     35,
     36,
     37,
     38
    ]
   },
   "wings": {
    "mode": "once",
    "next": "idle",
    "frames": [
     19,
     20,
     21,
     22,
     23,
     24,
     25,
     26,
     27,
     28
    ]
   },
   "jump": {
    "mode": "once",
    "next": "idle",
    "speed": 80,
    "frames": [
     29,
     30,
     31,
     32,
     33,
     34,
     35,
     36,
     37,
     38
    ]
   },
   "look": {
    "mode": "pingpong",
    "fps": 8,
    "frames": [
     39,
     40,
     41,
     42,
     43,
     44,
     45,
     46,
     47,
     48,
     49,
     50,
     51
    ]
   },
   "sit": {
    "mode": "pingpong",
    "fps": 8,
    "frames": [
     0,
     1,
     2,
     3,
     4,
     5,
     6,
     7,
     8,
     9,
     10,
     11,
     12,
     13,
     14,
     15,
     16,
     17,
     18
    ]
   },
   "liedown": {
    "mode": "once",
    "next": "lie",
    "frames": [
     52,
     53,
     54,
     55,
     56,
     57,
     58,
     59,
     60,
     61,
     62,
     63,
     64,
     65,
     66,
     67
    ]
   },
   "lie": {
    "mode": "pingpong",
    "fps": 6,
    "frames": [
     68,
     69,
     70,
     71,
     72,
     73,
     74,
     75,
     76,
     77,
     78,
     79,
     80,
     81,
     82,
     83,
     84,
     85
    ]
   },
   "getup": {
    "mode": "once",
    "next": "idle",
    "frames": [
     86,
     87,
     88,
     89,
     90,
     91,
     92,
     93,
     94,
     95,
     96,
     97,
     98,
     99,
     100,
     101,
     102,
     103,
     104,
     105
    ]
   }
  },
  "palette": [
   "#d5c1a6",
   "#aeada8",
   "#c6ab90",
   "#c7a46c",
   "#74644e",
   "#584e46"
  ],
  "jump": "jump",
  "play": "wings",
  "fun": [
   "wings",
   "look"
  ],
  "flies": true
 }
};
