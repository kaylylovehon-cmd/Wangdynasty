import type { MemberTierId } from '../types';

export interface PresetMemberSeed {
  docId: string;
  id: number;
  code: string;
  name: string;
  tier: MemberTierId;
  expiresAt: string;
}

function isoNoon(yearAd: number, month1To12: number, day: number): string {
  const mm = String(month1To12).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${yearAd}-${mm}-${dd}T12:00:00.000Z`;
}

const RAW_PRESET_MEMBERS: {
  name: string;
  tier: MemberTierId;
  expiresAt: string;
}[] = [
  // VVIP Member — 70 รายการ
  { name: 'Miguel Zen Bradford', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 3) },
  { name: 'Marco Caruso', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 10) },
  { name: 'Xincere Yang', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 10) },
  { name: 'Vanell Levesta', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 10) },
  { name: 'Leon Cole', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 10) },
  { name: 'Lewis Blackpool', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 10) },
  { name: 'Junko Mizumoto', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 10) },
  { name: 'Jinwoo Kang', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 11) },
  { name: 'Sofia Henderson', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 11) },
  { name: 'Ethania Blackham', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 12) },
  { name: 'Noir Luminak', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 12) },
  { name: 'Garret Wallenka', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 12) },
  { name: 'Zensuke Touya', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 13) },
  { name: 'Charon Salvatore', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 13) },
  { name: 'Assawin Ravenstar', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 15) },
  { name: 'Brook Harrison', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 16) },
  { name: 'Elmo SaintScarlet', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 17) },
  { name: 'Scott Raindell', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 19) },
  { name: 'Verification Probe', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 19) },
  { name: 'Kyle Zedler', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 20) },
  { name: 'Max Well', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 20) },
  { name: 'Ereshkigal De Vries', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 21) },
  { name: 'Nyra Malvagio', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 21) },
  { name: 'Virellantia Duskveira', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 23) },
  { name: 'Kusunoki Karen', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 24) },
  { name: 'Rika Karen', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 24) },
  { name: 'Ryujin Patrick Karen', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 24) },
  { name: 'Hector Sereno', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 24) },
  { name: 'Alizia Havremys', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 24) },
  { name: 'Vieng Hill', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 24) },
  { name: 'Serena Hwang', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 25) },
  { name: 'Hope Weiser', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 25) },
  { name: 'Hyein Nam', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 25) },
  { name: 'Jonathan Alexander Whitmore', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 26) },
  { name: 'Gideon Crowe', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 28) },
  { name: 'Tian Zhi Fan', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 26) },
  { name: 'Choyun Park', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 27) },
  { name: 'Alessandra Montoya', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 27) },
  { name: 'Frost Matinez', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 27) },
  { name: 'Negan Quinn', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 28) },
  { name: 'Sol Montgomoery', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 28) },
  { name: 'Ryo Karen', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 28) },
  { name: 'Airi Fuji', tier: 'VVIP', expiresAt: isoNoon(2026, 11, 29) },
  { name: 'Apus Del Evanessca', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 1) },
  { name: 'Rafa Hawskins', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 1) },
  { name: 'Sumalin Yang', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 1) },
  { name: 'Aisu Mizumoto', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 2) },
  { name: 'Thalia Miranda Kyle', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 2) },
  { name: 'Selina Lindner', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 2) },
  { name: 'Maxine Vega', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 3) },
  { name: 'Morgan Archon', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 3) },
  { name: 'Kinn Minazuki', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 3) },
  { name: 'Vania Bathory', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 4) },
  { name: 'Black Morow', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 4) },
  { name: 'GeGee Wang', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 5) },
  { name: 'Beluga Graves', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 6) },
  { name: 'Ming Ming', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 7) },
  { name: 'Fenja Fangwyrm', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 8) },
  { name: 'Sue Costa', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 8) },
  { name: 'Breeze OceanSpring', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 9) },
  { name: 'Dylan Smith', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 9) },
  { name: 'Ruki Lee', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 10) },
  { name: 'Fliona Famula', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 10) },
  { name: 'Wooju kim', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 10) },
  { name: 'Justin Myers', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 10) },
  { name: 'Skyler Bathor', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 12) },
  { name: 'Noah Kylina Zevares', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 13) },
  { name: 'Julian Emerson', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 17) },
  { name: 'Kenji Miler', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 18) },
  { name: 'Vincent Ashford', tier: 'VVIP', expiresAt: isoNoon(2026, 12, 19) },

  // Silver Member — 20 รายการ
  { name: 'Nikolai Lysander', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 2) },
  { name: 'Ravik Dorne', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 8) },
  { name: 'Ash Costa', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 8) },
  { name: 'SongLhong Yang', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 8) },
  { name: 'Casper Prescott', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 9) },
  { name: 'Yu Jeon', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 9) },
  { name: 'Medea Chacalo', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 10) },
  { name: 'Zoe Levarov', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 10) },
  { name: 'Dawit Mekonnen', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 10) },
  { name: 'Cherryn Wyndermoor', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 11) },
  { name: 'Carter Munk', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 12) },
  { name: 'Giselle Ho', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 12) },
  { name: 'Somying Daorai', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 13) },
  { name: 'Dojin Baek', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 14) },
  { name: 'Aurora Lucie', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 14) },
  { name: 'Gilbert Halliburton', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 14) },
  { name: 'Elianna Bathory', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 16) },
  { name: 'Mere Garcia', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 19) },
  { name: 'Orwell Lucie', tier: 'SILVER', expiresAt: isoNoon(2026, 12, 21) },
  { name: 'Taylor Harrison', tier: 'SILVER', expiresAt: isoNoon(2027, 1, 8) },

  // Gold Member — 3 รายการ
  { name: 'Cloak Onenine', tier: 'GOLD', expiresAt: isoNoon(2026, 12, 8) },
  { name: 'Matthew WestWood', tier: 'GOLD', expiresAt: isoNoon(2026, 12, 28) },
  { name: 'Sanite Gabriella', tier: 'GOLD', expiresAt: isoNoon(2027, 1, 1) },

  // Black Member — 15 รายการ
  { name: 'Apollow Genozide', tier: 'BLACK', expiresAt: isoNoon(2026, 11, 29) },
  { name: 'Eunmi Choi', tier: 'BLACK', expiresAt: isoNoon(2026, 12, 1) },
  { name: 'Simon Spencer', tier: 'BLACK', expiresAt: isoNoon(2026, 12, 6) },
  { name: 'Cassidy Sanchez', tier: 'BLACK', expiresAt: isoNoon(2026, 12, 7) },
  { name: 'Venus Willis', tier: 'BLACK', expiresAt: isoNoon(2026, 12, 9) },
  { name: 'Zane Orlovsky', tier: 'BLACK', expiresAt: isoNoon(2026, 12, 12) },
  { name: 'Morgan Cooper', tier: 'BLACK', expiresAt: isoNoon(2026, 12, 15) },
  { name: 'Surf Harrison', tier: 'BLACK', expiresAt: isoNoon(2026, 12, 18) },
  { name: 'Arthur Wang', tier: 'BLACK', expiresAt: isoNoon(2026, 12, 19) },
  { name: 'Kirin Devaakkara', tier: 'BLACK', expiresAt: isoNoon(2026, 12, 28) },
  { name: 'Alan Hawkins', tier: 'BLACK', expiresAt: isoNoon(2027, 1, 1) },
  { name: 'Leica Spencer', tier: 'BLACK', expiresAt: isoNoon(2027, 1, 2) },
  { name: 'Portia Leong', tier: 'BLACK', expiresAt: isoNoon(2027, 1, 3) },
  { name: 'Jake Weiser', tier: 'BLACK', expiresAt: isoNoon(2027, 1, 3) },
  { name: 'Kenzo Wang', tier: 'BLACK', expiresAt: isoNoon(2027, 3, 27) },
];

export const PRESET_MEMBERS: PresetMemberSeed[] = RAW_PRESET_MEMBERS.map(
  (item, idx) => {
    const seq = idx + 1;
    const padded = String(seq).padStart(3, '0');
    return {
      docId: `preset_mem_${padded}`,
      id: 900000 + seq,
      code: `#MEM-${String(1000 + seq)}`,
      name: item.name,
      tier: item.tier,
      expiresAt: item.expiresAt,
    };
  }
);
