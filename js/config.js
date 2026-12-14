(function (global) {
  "use strict";

  const PvZ = (global.PvZ = global.PvZ || {});

  // Exact 16:9 logical canvas matching 1920x1080 lawn.png (0.6x scale)
  // Grass starts around x=582 (349), y=124 (74) and spans 9x5 checkered tiles
  PvZ.GRID = {
    CANVAS_W: 1152,
    CANVAS_H: 648,
    ROWS: 5,
    COLS: 9,
    LEFT: 350,
    TOP: 74,
    CELL_W: 88.5,
    CELL_H: 109
  };

  PvZ.PLANTS = [
    {
      id: "sunflower",
      name: "Sunflower",
      fullName: "Bunga Matahari",
      card: "assets/images/cards/SunFlower.png",
      cost: 50,
      cooldown: 6.5,
      hp: 100,
      produceInterval: 11.5,
      initialProduceDelay: 4.8,
      key: "1",
      desc: "Menghasilkan 25 energi matahari secara berkala untuk menanam pertahanan lain."
    },
    {
      id: "peashooter",
      name: "Peashooter",
      fullName: "Penembak Kacang",
      card: "assets/images/cards/PeaShooter.png",
      cost: 100,
      cooldown: 6.0,
      hp: 100,
      fireRate: 1.45,
      damage: 22,
      key: "2",
      desc: "Menembakkan sebutir kacang hijau lurus ke depan setiap kali zombie berada di jalurnya."
    },
    {
      id: "wallnut",
      name: "Wall-nut",
      fullName: "Kacang Pelindung",
      card: "assets/images/cards/WallNut.png",
      cost: 50,
      cooldown: 16.0,
      hp: 750,
      key: "3",
      desc: "Cangkang sangat keras untuk menahan laju zombie sambil tanaman lain menyerang."
    },
    {
      id: "snowpea",
      name: "Snow Pea",
      fullName: "Kacang Es",
      card: "assets/images/cards/SnowPea.png",
      cost: 175,
      cooldown: 7.0,
      hp: 100,
      fireRate: 1.5,
      damage: 22,
      chillDuration: 4.5,
      key: "4",
      desc: "Menembakkan kacang beku yang melukai sekaligus memperlambat gerak dan gigitan zombie."
    },
    {
      id: "potatomine",
      name: "Potato Mine",
      fullName: "Ranjau Kentang",
      card: "assets/images/cards/PotatoMine.png",
      cost: 25,
      cooldown: 15.0,
      hp: 100,
      armTime: 8.5,
      damage: 1800,
      key: "5",
      desc: "Memerlukan beberapa detik untuk aktif di dalam tanah lalu meledakkan zombie yang menginjaknya."
    },
    {
      id: "chomper",
      name: "Chomper",
      fullName: "Chomper",
      card: "assets/images/cards/Chomper.png",
      cost: 150,
      cooldown: 7.5,
      hp: 150,
      chewTime: 20.0,
      key: "6",
      desc: "Melalap satu zombie di depannya secara utuh, namun rentan saat sedang mengunyah."
    },
    {
      id: "repeater",
      name: "Repeater",
      fullName: "Penembak Ganda",
      card: "assets/images/cards/Repeater.png",
      cost: 200,
      cooldown: 7.0,
      hp: 100,
      fireRate: 1.5,
      burstDelay: 0.18,
      damage: 22,
      key: "7",
      desc: "Menembakkan dua butir kacang secara beruntun untuk daya serang dua kali lipat."
    },
    {
      id: "cherrybomb",
      name: "Cherry Bomb",
      fullName: "Bom Ceri",
      card: "assets/images/cards/CherryBomb.png",
      cost: 150,
      cooldown: 26.0,
      hp: 300,
      fuseTime: 0.9,
      damage: 1800,
      key: "8",
      desc: "Meledak dalam area tiga kali tiga kotak dan menghanguskan semua zombie di sekitarnya."
    },
    {
      id: "jalapeno",
      name: "Jalapeno",
      fullName: "Cabai Jalapeno",
      card: "assets/images/cards/Jalapeno.png",
      cost: 125,
      cooldown: 28.0,
      hp: 300,
      fuseTime: 0.85,
      damage: 1800,
      key: "9",
      desc: "Membakar seluruh satu jalur dari ujung ke ujung untuk melenyapkan semua zombie di baris itu."
    }
  ];

  PvZ.PLANT_MAP = {};
  PvZ.PLANTS.forEach(function (plant) {
    PvZ.PLANT_MAP[plant.id] = plant;
  });

  PvZ.ZOMBIES = {
    normal: {
      id: "normal",
      name: "Zombie Biasa",
      hp: 110,
      armor: 0,
      armorType: null,
      speed: 20,
      biteDps: 34,
      score: 100,
      animWalk: "zombie_normal_run",
      animEat: "zombie_normal_eat",
      desc: "Zombie halaman klasik dengan kecepatan sedang dan daya tahan standar."
    },
    flag: {
      id: "flag",
      name: "Zombie Bendera",
      hp: 130,
      armor: 0,
      armorType: null,
      speed: 26,
      biteDps: 36,
      score: 150,
      animWalk: "zombie_flag_walk",
      animEat: "zombie_flag_eat",
      desc: "Pemimpin gelombang besar yang membawa bendera merah dan berjalan lebih cepat."
    },
    cone: {
      id: "cone",
      name: "Zombie Kerucut",
      hp: 110,
      armor: 180,
      armorType: "cone",
      speed: 20,
      biteDps: 34,
      score: 180,
      animWalk: "zombie_cone_walk",
      animEat: "zombie_cone_eat",
      desc: "Mengenakan kerucut lalu lintas yang membuatnya dua setengah kali lebih tahan lama."
    },
    bucket: {
      id: "bucket",
      name: "Zombie Ember",
      hp: 110,
      armor: 430,
      armorType: "bucket",
      speed: 19,
      biteDps: 36,
      score: 320,
      animWalk: "zombie_bucket_walk",
      animEat: "zombie_normal_eat",
      desc: "Dilindungi ember besi super tebal. Butuh Repeater, Snow Pea, Chomper, atau ledakan."
    }
  };

  PvZ.ZOMBIE_LIST = [
    PvZ.ZOMBIES.normal,
    PvZ.ZOMBIES.flag,
    PvZ.ZOMBIES.cone,
    PvZ.ZOMBIES.bucket
  ];

  // 10 escalating stages alternating Day and Night with progressively tougher waves
  PvZ.STAGES = [
    {
      id: 0,
      stageNum: 1,
      name: "Stage 1: Pemanasan Siang",
      shortName: "Stage 1",
      theme: "day",
      startSun: 150,
      skySunInterval: 8.5,
      flags: [0.84],
      waves: [
        { delay: 8, entries: [{ type: "normal", count: 1 }] },
        { delay: 11, entries: [{ type: "normal", count: 1 }] },
        { delay: 11, entries: [{ type: "normal", count: 2 }] },
        { delay: 11, entries: [{ type: "normal", count: 2 }, { type: "cone", count: 1 }] },
        { delay: 12, entries: [{ type: "normal", count: 2 }, { type: "cone", count: 1 }] },
        {
          delay: 13,
          banner: "Gelombang besar zombie mendekat",
          isFinal: true,
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 1 }
          ]
        }
      ]
    },
    {
      id: 1,
      stageNum: 2,
      name: "Stage 2: Barisan Kerucut",
      shortName: "Stage 2",
      theme: "day",
      startSun: 150,
      skySunInterval: 8.5,
      flags: [0.84],
      waves: [
        { delay: 8, entries: [{ type: "normal", count: 1 }] },
        { delay: 10, entries: [{ type: "normal", count: 2 }] },
        { delay: 10, entries: [{ type: "cone", count: 1 }, { type: "normal", count: 1 }] },
        { delay: 11, entries: [{ type: "cone", count: 2 }, { type: "normal", count: 1 }] },
        { delay: 11, entries: [{ type: "cone", count: 2 }, { type: "normal", count: 2 }] },
        { delay: 11, entries: [{ type: "cone", count: 2 }, { type: "normal", count: 2 }] },
        {
          delay: 12,
          banner: "Gelombang besar zombie mendekat",
          isFinal: true,
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 3 }
          ]
        }
      ]
    },
    {
      id: 2,
      stageNum: 3,
      name: "Stage 3: Serbuan Siang",
      shortName: "Stage 3",
      theme: "day",
      startSun: 150,
      skySunInterval: 8.5,
      flags: [0.48, 0.88],
      waves: [
        { delay: 7, entries: [{ type: "normal", count: 1 }] },
        { delay: 10, entries: [{ type: "normal", count: 2 }] },
        { delay: 10, entries: [{ type: "cone", count: 2 }] },
        { delay: 11, entries: [{ type: "normal", count: 2 }, { type: "cone", count: 1 }] },
        {
          delay: 12,
          banner: "Gelombang besar zombie mendekat",
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 2 },
            { type: "bucket", count: 1 }
          ]
        },
        { delay: 13, entries: [{ type: "cone", count: 2 }, { type: "normal", count: 2 }] },
        { delay: 12, entries: [{ type: "bucket", count: 1 }, { type: "cone", count: 2 }] },
        {
          delay: 13,
          banner: "Gelombang terakhir dimulai",
          isFinal: true,
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 3 },
            { type: "bucket", count: 1 }
          ]
        }
      ]
    },
    {
      id: 3,
      stageNum: 4,
      name: "Stage 4: Pertahanan Depan",
      shortName: "Stage 4",
      theme: "day",
      startSun: 150,
      skySunInterval: 8.5,
      flags: [0.46, 0.88],
      waves: [
        { delay: 7, entries: [{ type: "normal", count: 2 }] },
        { delay: 10, entries: [{ type: "cone", count: 2 }] },
        { delay: 10, entries: [{ type: "bucket", count: 1 }, { type: "normal", count: 2 }] },
        { delay: 11, entries: [{ type: "cone", count: 2 }, { type: "normal", count: 2 }] },
        {
          delay: 12,
          banner: "Gelombang besar zombie mendekat",
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 3 },
            { type: "bucket", count: 2 }
          ]
        },
        { delay: 13, entries: [{ type: "bucket", count: 2 }, { type: "normal", count: 2 }] },
        { delay: 12, entries: [{ type: "cone", count: 3 }, { type: "bucket", count: 1 }] },
        {
          delay: 13,
          banner: "Gelombang terakhir dimulai",
          isFinal: true,
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 5 },
            { type: "cone", count: 4 },
            { type: "bucket", count: 2 }
          ]
        }
      ]
    },
    {
      id: 4,
      stageNum: 5,
      name: "Stage 5: Malam Pertama",
      shortName: "Stage 5",
      theme: "night",
      startSun: 225,
      skySunInterval: 15.0,
      flags: [0.46, 0.88],
      waves: [
        { delay: 8, entries: [{ type: "normal", count: 2 }] },
        { delay: 10, entries: [{ type: "cone", count: 2 }, { type: "normal", count: 1 }] },
        { delay: 11, entries: [{ type: "bucket", count: 1 }, { type: "normal", count: 2 }] },
        { delay: 11, entries: [{ type: "cone", count: 2 }, { type: "bucket", count: 1 }] },
        {
          delay: 13,
          banner: "Gelombang besar zombie mendekat",
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 3 },
            { type: "bucket", count: 2 }
          ]
        },
        { delay: 13, entries: [{ type: "bucket", count: 2 }, { type: "cone", count: 2 }] },
        {
          delay: 13,
          banner: "Gelombang terakhir dimulai",
          isFinal: true,
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 5 },
            { type: "cone", count: 3 },
            { type: "bucket", count: 3 }
          ]
        }
      ]
    },
    {
      id: 5,
      stageNum: 6,
      name: "Stage 6: Kabut Malam",
      shortName: "Stage 6",
      theme: "night",
      startSun: 225,
      skySunInterval: 16.0,
      flags: [0.45, 0.88],
      waves: [
        { delay: 7, entries: [{ type: "normal", count: 2 }, { type: "cone", count: 1 }] },
        { delay: 10, entries: [{ type: "cone", count: 2 }, { type: "bucket", count: 1 }] },
        { delay: 10, entries: [{ type: "normal", count: 3 }, { type: "cone", count: 2 }] },
        { delay: 11, entries: [{ type: "bucket", count: 2 }, { type: "normal", count: 2 }] },
        {
          delay: 12,
          banner: "Gelombang besar zombie mendekat",
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 4 },
            { type: "bucket", count: 3 }
          ]
        },
        { delay: 13, entries: [{ type: "bucket", count: 2 }, { type: "cone", count: 3 }] },
        { delay: 12, entries: [{ type: "normal", count: 4 }, { type: "bucket", count: 2 }] },
        {
          delay: 13,
          banner: "Gelombang terakhir dimulai",
          isFinal: true,
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 5 },
            { type: "cone", count: 4 },
            { type: "bucket", count: 4 }
          ]
        }
      ]
    },
    {
      id: 6,
      stageNum: 7,
      name: "Stage 7: Pasukan Besi",
      shortName: "Stage 7",
      theme: "day",
      startSun: 175,
      skySunInterval: 8.0,
      flags: [0.44, 0.88],
      waves: [
        { delay: 7, entries: [{ type: "cone", count: 2 }, { type: "normal", count: 1 }] },
        { delay: 9, entries: [{ type: "bucket", count: 1 }, { type: "cone", count: 2 }] },
        { delay: 10, entries: [{ type: "bucket", count: 2 }, { type: "normal", count: 2 }] },
        { delay: 10, entries: [{ type: "cone", count: 3 }, { type: "bucket", count: 2 }] },
        {
          delay: 12,
          banner: "Gelombang besar zombie mendekat",
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 4 },
            { type: "bucket", count: 4 }
          ]
        },
        { delay: 12, entries: [{ type: "bucket", count: 3 }, { type: "cone", count: 2 }] },
        { delay: 11, entries: [{ type: "bucket", count: 3 }, { type: "normal", count: 3 }] },
        {
          delay: 13,
          banner: "Gelombang terakhir dimulai",
          isFinal: true,
          entries: [
            { type: "flag", count: 2 },
            { type: "normal", count: 5 },
            { type: "cone", count: 5 },
            { type: "bucket", count: 5 }
          ]
        }
      ]
    },
    {
      id: 7,
      stageNum: 8,
      name: "Stage 8: Gelombang Cepat",
      shortName: "Stage 8",
      theme: "day",
      startSun: 175,
      skySunInterval: 7.5,
      flags: [0.30, 0.62, 0.90],
      waves: [
        { delay: 6, entries: [{ type: "cone", count: 2 }, { type: "normal", count: 2 }] },
        { delay: 9, entries: [{ type: "bucket", count: 2 }, { type: "cone", count: 2 }] },
        {
          delay: 11,
          banner: "Gelombang besar ke 1 mendekat",
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 4 },
            { type: "bucket", count: 3 }
          ]
        },
        { delay: 11, entries: [{ type: "bucket", count: 3 }, { type: "cone", count: 3 }] },
        {
          delay: 11,
          banner: "Gelombang besar ke 2 mendekat",
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 5 },
            { type: "cone", count: 5 },
            { type: "bucket", count: 4 }
          ]
        },
        { delay: 11, entries: [{ type: "bucket", count: 4 }, { type: "cone", count: 3 }] },
        {
          delay: 12,
          banner: "Gelombang terakhir dimulai",
          isFinal: true,
          entries: [
            { type: "flag", count: 2 },
            { type: "normal", count: 6 },
            { type: "cone", count: 5 },
            { type: "bucket", count: 5 }
          ]
        }
      ]
    },
    {
      id: 8,
      stageNum: 9,
      name: "Stage 9: Malam Mencekam",
      shortName: "Stage 9",
      theme: "night",
      startSun: 250,
      skySunInterval: 17.5,
      flags: [0.30, 0.62, 0.90],
      waves: [
        { delay: 7, entries: [{ type: "cone", count: 3 }, { type: "normal", count: 2 }] },
        { delay: 9, entries: [{ type: "bucket", count: 2 }, { type: "cone", count: 3 }] },
        {
          delay: 11,
          banner: "Gelombang besar ke 1 mendekat",
          entries: [
            { type: "flag", count: 1 },
            { type: "normal", count: 4 },
            { type: "cone", count: 5 },
            { type: "bucket", count: 4 }
          ]
        },
        { delay: 12, entries: [{ type: "bucket", count: 4 }, { type: "cone", count: 3 }] },
        {
          delay: 12,
          banner: "Gelombang besar ke 2 mendekat",
          entries: [
            { type: "flag", count: 2 },
            { type: "normal", count: 5 },
            { type: "cone", count: 5 },
            { type: "bucket", count: 5 }
          ]
        },
        { delay: 11, entries: [{ type: "bucket", count: 4 }, { type: "cone", count: 4 }] },
        {
          delay: 13,
          banner: "Gelombang terakhir dimulai",
          isFinal: true,
          entries: [
            { type: "flag", count: 2 },
            { type: "normal", count: 6 },
            { type: "cone", count: 6 },
            { type: "bucket", count: 6 }
          ]
        }
      ]
    },
    {
      id: 9,
      stageNum: 10,
      name: "Stage 10: Pertahanan Terakhir",
      shortName: "Stage 10",
      theme: "night",
      startSun: 275,
      skySunInterval: 18.0,
      flags: [0.28, 0.60, 0.90],
      waves: [
        { delay: 6, entries: [{ type: "cone", count: 3 }, { type: "bucket", count: 1 }] },
        { delay: 9, entries: [{ type: "bucket", count: 3 }, { type: "cone", count: 3 }] },
        {
          delay: 11,
          banner: "Gelombang besar ke 1 mendekat",
          entries: [
            { type: "flag", count: 2 },
            { type: "normal", count: 5 },
            { type: "cone", count: 5 },
            { type: "bucket", count: 5 }
          ]
        },
        { delay: 11, entries: [{ type: "bucket", count: 4 }, { type: "cone", count: 4 }] },
        {
          delay: 11,
          banner: "Gelombang besar ke 2 mendekat",
          entries: [
            { type: "flag", count: 2 },
            { type: "normal", count: 6 },
            { type: "cone", count: 6 },
            { type: "bucket", count: 6 }
          ]
        },
        { delay: 11, entries: [{ type: "bucket", count: 5 }, { type: "cone", count: 5 }] },
        {
          delay: 12,
          banner: "Gelombang terakhir dimulai",
          isFinal: true,
          entries: [
            { type: "flag", count: 3 },
            { type: "normal", count: 7 },
            { type: "cone", count: 7 },
            { type: "bucket", count: 8 }
          ]
        }
      ]
    }
  ];

  // Alias for backwards compatibility
  PvZ.LEVELS = PvZ.STAGES;
})(window);
