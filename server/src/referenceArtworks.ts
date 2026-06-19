interface ReferencePixel {
  x: number;
  y: number;
  color: string;
}

interface SeedArtwork {
  name: string;
  author: string;
  description: string;
  width: number;
  height: number;
  pixels: ReferencePixel[];
}

export const seedArtworks: SeedArtwork[] = [
  {
    name: '蒙娜丽莎（简化版）',
    author: '达芬奇',
    description: '经典肖像画的像素艺术简化版，以神秘微笑闻名',
    width: 32,
    height: 32,
    pixels: generateMonaLisa(),
  },
  {
    name: '星月夜（简化版）',
    author: '梵高',
    description: '后印象派代表作，旋涡状的夜空',
    width: 32,
    height: 32,
    pixels: generateStarryNight(),
  },
  {
    name: '呐喊（简化版）',
    author: '爱德华·蒙克',
    description: '表现主义代表作，痛苦的人形',
    width: 32,
    height: 32,
    pixels: generateScream(),
  },
  {
    name: '戴珍珠耳环的少女（简化版）',
    author: '维米尔',
    description: '荷兰黄金时代经典肖像',
    width: 32,
    height: 32,
    pixels: generateGirlWithPearlEarring(),
  },
  {
    name: '最后的晚餐（简化版）',
    author: '达芬奇',
    description: '宗教题材壁画经典',
    width: 32,
    height: 32,
    pixels: generateLastSupper(),
  },
];

function generateMonaLisa(): ReferencePixel[] {
  const pixels: ReferencePixel[] = [];
  const skinTone = '#C68642';
  const darkSkin = '#8B4513';
  const dress = '#2C1608';
  const bgDark = '#1a1a2e';
  const bgMid = '#16213e';
  const smileDark = '#5C4033';

  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (y < 8) {
        if (y < 4 || x < 4 || x > 27) {
          pixels.push({ x, y, color: bgDark });
        } else {
          pixels.push({ x, y, color: bgMid });
        }
      } else if (y < 12) {
        if (x >= 10 && x <= 21) {
          pixels.push({ x, y, color: skinTone });
        } else if (x >= 6 && x <= 25) {
          pixels.push({ x, y, color: darkSkin });
        } else {
          pixels.push({ x, y, color: bgMid });
        }
      } else if (y < 20) {
        if (x >= 10 && x <= 21) {
          if (y === 15 && x >= 13 && x <= 18) {
            pixels.push({ x, y, color: smileDark });
          } else {
            pixels.push({ x, y, color: skinTone });
          }
        } else if (x >= 7 && x <= 24) {
          pixels.push({ x, y, color: darkSkin });
        } else {
          pixels.push({ x, y, color: bgMid });
        }
      } else {
        if (x >= 6 && x <= 25) {
          pixels.push({ x, y, color: dress });
        } else {
          pixels.push({ x, y, color: bgDark });
        }
      }
    }
  }
  return pixels;
}

function generateStarryNight(): ReferencePixel[] {
  const pixels: ReferencePixel[] = [];
  const darkBlue = '#0a043c';
  const midBlue = '#03506f';
  const lightBlue = '#0a97b0';
  const yellow = '#ffd700';
  const white = '#ffffff';
  const darkGreen = '#0f3d0f';
  const black = '#000000';

  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (y < 24) {
        const wave = Math.sin((x + y * 0.5) * 0.3);
        if (wave > 0.5) {
          pixels.push({ x, y, color: lightBlue });
        } else if (wave > 0) {
          pixels.push({ x, y, color: midBlue });
        } else {
          pixels.push({ x, y, color: darkBlue });
        }
        if ((x === 5 && y === 5) || (x === 25 && y === 8) || (x === 16 && y === 3)) {
          pixels.push({ x, y, color: yellow });
          if (x > 0) pixels.push({ x: x - 1, y, color: white });
          if (x < 31) pixels.push({ x: x + 1, y, color: white });
        }
      } else {
        if (x > 10 && x < 20 && y > 26) {
          pixels.push({ x, y, color: darkGreen });
        } else {
          pixels.push({ x, y, color: black });
        }
      }
    }
  }
  return pixels;
}

function generateScream(): ReferencePixel[] {
  const pixels: ReferencePixel[] = [];
  const red = '#8B0000';
  const orange = '#FF4500';
  const yellow = '#FFA500';
  const skin = '#FFDAB9';
  const dark = '#2c1810';
  const blue = '#4169E1';

  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const wave = Math.sin((y * 0.4 + x * 0.2));
      if (wave > 0.3) {
        pixels.push({ x, y, color: red });
      } else if (wave > 0) {
        pixels.push({ x, y, color: orange });
      } else if (wave > -0.3) {
        pixels.push({ x, y, color: yellow });
      } else {
        pixels.push({ x, y, color: blue });
      }
    }
  }
  for (let y = 10; y < 22; y++) {
    for (let x = 12; x < 20; x++) {
      if (x >= 13 && x <= 18 && y >= 11 && y <= 20) {
        pixels.push({ x, y, color: skin });
      } else {
        pixels.push({ x, y, color: dark });
      }
    }
  }
  return pixels;
}

function generateGirlWithPearlEarring(): ReferencePixel[] {
  const pixels: ReferencePixel[] = [];
  const bgBlue = '#1a3a5c';
  const skin = '#E8BEAC';
  const darkHair = '#1a1a1a';
  const turbanBlue = '#2d5a7b';
  const turbanYellow = '#DAA520';
  const pearl = '#FFFACD';
  const dress = '#0a0a0a';

  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (y < 8) {
        if (x >= 8 && x <= 23 && y >= 2) {
          if (y === 6 && x >= 18 && x <= 21) {
            pixels.push({ x, y, color: turbanYellow });
          } else {
            pixels.push({ x, y, color: turbanBlue });
          }
        } else {
          pixels.push({ x, y, color: bgBlue });
        }
      } else if (y < 20) {
        if (x >= 10 && x <= 21) {
          pixels.push({ x, y, color: skin });
          if (x === 21 && y >= 14 && y <= 16) {
            pixels.push({ x, y, color: pearl });
          }
        } else if (x >= 7 && x <= 24) {
          pixels.push({ x, y, color: darkHair });
        } else {
          pixels.push({ x, y, color: bgBlue });
        }
      } else {
        if (x >= 7 && x <= 24) {
          pixels.push({ x, y, color: dress });
        } else {
          pixels.push({ x, y, color: bgBlue });
        }
      }
    }
  }
  return pixels;
}

function generateLastSupper(): ReferencePixel[] {
  const pixels: ReferencePixel[] = [];
  const wall = '#D2B48C';
  const table = '#8B4513';
  const robe = '#191970';
  const skin = '#F5DEB3';
  const dark = '#2c2c2c';

  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (y < 10) {
        pixels.push({ x, y, color: wall });
      } else if (y < 14) {
        if (x >= 2 && x <= 29) {
          for (let i = 0; i < 13; i++) {
            const px = 3 + i * 2;
            if (x === px || x === px + 1) {
              pixels.push({ x, y, color: skin });
            }
          }
        } else {
          pixels.push({ x, y, color: wall });
        }
      } else if (y < 20) {
        if (x >= 2 && x <= 29) {
          for (let i = 0; i < 13; i++) {
            const px = 2 + i * 2;
            if (x >= px && x <= px + 1) {
              if (i === 6) {
                pixels.push({ x, y, color: '#FFD700' });
              } else {
                pixels.push({ x, y, color: robe });
              }
            }
          }
        } else {
          pixels.push({ x, y, color: wall });
        }
      } else if (y < 24) {
        if (x >= 1 && x <= 30) {
          pixels.push({ x, y, color: table });
        } else {
          pixels.push({ x, y, color: wall });
        }
      } else {
        pixels.push({ x, y, color: dark });
      }
    }
  }
  return pixels;
}

export default seedArtworks;
