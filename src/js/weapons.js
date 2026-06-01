// Описание оружия. clip = -1 значит бесконечные патроны (пистолет).

export const WEAPONS = [
  {
    id: "pistol",
    name: "Пистолет",
    damage: 25,
    fireDelay: 0.32,   // секунды между выстрелами
    bulletSpeed: 620,
    pellets: 1,        // сколько пуль за выстрел
    spread: 0.04,      // разброс в радианах
    clip: -1,          // бесконечно
    reloadTime: 0,
    color: "#ffe27a",
  },
  {
    id: "shotgun",
    name: "Дробовик",
    damage: 18,
    fireDelay: 0.85,
    bulletSpeed: 560,
    pellets: 6,
    spread: 0.32,
    clip: 6,
    reloadTime: 1.4,
    color: "#ff9d4d",
  },
  {
    id: "rifle",
    name: "Винтовка",
    damage: 38,
    fireDelay: 0.12,
    bulletSpeed: 820,
    pellets: 1,
    spread: 0.06,
    clip: 25,
    reloadTime: 1.8,
    color: "#7adfff",
  },
];

export function getWeapon(id) {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}
