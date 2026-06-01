// Вещи и ресурсы, которые можно подобрать клавишей E.

export const ITEM_TYPES = {
  medkit:  { label: "Аптечка",  color: "#ff5d6c", glyph: "+",  desc: "+40 здоровья" },
  ammo:    { label: "Патроны",  color: "#7adfff", glyph: "•",  desc: "обойма пополнена" },
  scrap:   { label: "Хлам",     color: "#caa15a", glyph: "✦",  desc: "+1 хлам" },
  shotgun: { label: "Дробовик", color: "#ff9d4d", glyph: "▣",  desc: "новое оружие" },
  rifle:   { label: "Винтовка", color: "#7adfff", glyph: "▤",  desc: "новое оружие" },
};

export class Item {
  constructor(x, y, type) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.radius = 12;
    this.bob = Math.random() * Math.PI * 2; // покачивание для красоты
    this.taken = false;
  }

  get def() {
    return ITEM_TYPES[this.type];
  }
}
