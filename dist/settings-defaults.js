export default {
  "version": 1,
  "shared": {
    "easing": "out",
    "seconds": 2,
    "handsetArtwork": "live"
  },
  "effects": {
    "headline": {
      "start": 5,
      "settle": 32,
      "travel": 55,
      "stagger": 0
    },
    "copy": {
      "start": 5,
      "settle": 32,
      "travel": 55,
      "stagger": 7
    },
    "group": {
      "start": 5,
      "settle": 32,
      "travel": 28,
      "stagger": 7
    },
    "photo": {
      "start": 0,
      "settle": 68,
      "travel": 24
    },
    "portrait": {
      "start": 12,
      "settle": 56,
      "travel": 100
    },
    "handset": {
      "start": 18,
      "settle": 54,
      "travel": 46,
      "blur": 8
    },
    "screen": {
      "start": 54,
      "settle": 78,
      "travel": 100
    }
  },
  "finish": {
    "grain": 5,
    "grainRate": 8,
    "vignette": 9,
    "vignetteClear": 57
  },
  "atmosphere": {
    "studioLight": 100,
    "fogDensity": 100,
    "fogSpeed": 1,
    "fogTravel": 6
  },
  "opening": {
    "heroFade": 28,
    "approachTravel": 144,
    "promiseTravel": 51,
    "guideTravel": 155,
    "blurIn": 5,
    "blurOut": 6
  },
  "scroll": {
    "smooth": true,
    "preventBounce": true,
    "selectableText": false,
    "textTrigger": 92,
    "guideTrigger": 90
  },
  "flight": [
    {
      "name": "First light",
      "at": 0,
      "camera": 0,
      "green": 0
    },
    {
      "name": "Exterior",
      "at": 12,
      "camera": 8,
      "green": 0
    },
    {
      "name": "Approach",
      "at": 30,
      "camera": 47,
      "green": 0
    },
    {
      "name": "Threshold",
      "at": 43,
      "camera": 70,
      "green": 0
    },
    {
      "name": "Violet room",
      "at": 53,
      "camera": 79,
      "green": 4
    },
    {
      "name": "Cool light",
      "at": 76,
      "camera": 90,
      "green": 45
    },
    {
      "name": "Green room",
      "at": 100,
      "camera": 100,
      "green": 100
    }
  ]
};
