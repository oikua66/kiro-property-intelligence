import type { ChecklistItem, InspectionChecklist, ChecklistProperty } from './types';

type ItemTemplate = Omit<ChecklistItem, 'status' | 'comment' | 'mediaRefs'>;
const COMMON: ItemTemplate[] = [
  {id:'access',section:'Здание и окружение',title:'Доступ, подъезд и общие зоны',guidance:'Проверить вход, освещение, пути эвакуации; зафиксировать замечания, не делать вывод о соответствии нормам',recommended:true},
  {id:'structure',section:'Состояние помещения',title:'Видимые трещины и деформации',guidance:'Отметить место, размер и фото; причины устанавливает профильный специалист',recommended:true},
  {id:'moisture',section:'Состояние помещения',title:'Сырость, протечки, пятна и запахи',guidance:'Осмотреть потолки, углы и зоны у труб; скрытые дефекты этим осмотром не исключаются',recommended:true},
  {id:'windows',section:'Состояние помещения',title:'Окна, двери и уплотнения',guidance:'Проверить открывание, видимые повреждения, сквозняки',recommended:true},
  {id:'electrical',section:'Инженерные системы',title:'Электрика — только визуальный осмотр',guidance:'Осмотреть щит без вскрытия, розетки без разборки, следы перегрева; не проводить испытаний под напряжением',recommended:true},
  {id:'water',section:'Инженерные системы',title:'Вода и канализация',guidance:'Проверить видимые трубы, подтеки, давление при разрешённом использовании',recommended:true},
  {id:'heating',section:'Инженерные системы',title:'Отопление и вентиляция',guidance:'Проверить видимые приборы и доступные вентиляционные решетки; эффективность требует измерений',recommended:true},
  {id:'documents',section:'Документы и вопросы',title:'Документы и заявленные характеристики',guidance:'Записать недостающие документы и несоответствия со слов продавца; юридическая экспертиза не проводится',recommended:true}
];
const APARTMENT: ItemTemplate[] = [
  {id:'common-roof',section:'Здание и окружение',title:'Лифт, лестница, крыша / последний этаж',guidance:'Оценить доступные общие зоны; состояние крыши — лишь по видимым признакам',recommended:true},
  {id:'balcony',section:'Состояние помещения',title:'Балкон, лоджия, наружные примыкания',guidance:'Видимые трещины, протечки, ограждения; не нагружать конструкцию',recommended:true}
];
const HOUSE: ItemTemplate[] = [
  {id:'roof',section:'Здание и окружение',title:'Кровля и водоотвод с безопасной точки',guidance:'Осмотр с земли или доступной безопасной площадки; не подниматься на крышу',recommended:true},
  {id:'site',section:'Здание и окружение',title:'Участок, отмостка и дренаж',guidance:'Отметить стоячую воду, уклоны и видимые повреждения',recommended:true},
  {id:'utility',section:'Инженерные системы',title:'Автономные системы и подключения',guidance:'Зафиксировать заявленные подключения, септик, котёл; не вскрывать и не запускать оборудование',recommended:true}
];
function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string,unknown> : {};
}
function classify(record: ChecklistProperty): InspectionChecklist['propertyType'] {
  const t = String(asObj(record.property).type ?? '').toLowerCase();
  if (/квар|apartment|flat|stan\b/.test(t)) return 'apartment';
  if (/дом|будин|house|villa|кућа/.test(t)) return 'house';
  return 'general';
}
export function generateInspectionChecklist(record: ChecklistProperty, now = new Date().toISOString()): InspectionChecklist {
  const propertyType = classify(record);
  const templates = [...COMMON, ...(propertyType === 'apartment' ? APARTMENT : propertyType === 'house' ? HOUSE : [])];
  const seen = new Set<string>();
  const items = templates.filter(item => {if(seen.has(item.id)) return false; seen.add(item.id); return true;})
    .map(item => ({...item,status:'unchecked' as const,comment:'',mediaRefs:[]}));
  return {
    schemaVersion:'0.1',
    propertyId:String(record.property_id ?? 'unassigned'),
    propertyType,
    generatedAt:now,
    items,
    disclaimer:'Предварительный визуальный чек-лист. Не является техническим обследованием, сертификатом или юридическим заключением.'
  };
}
