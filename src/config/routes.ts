export type CmsRouteCategory = 'main' | 'game' | 'store' | 'news' | 'tools' | 'account' | 'legal'
export type CmsRouteDefinition = { path: string; title: string; titleEn: string; category: CmsRouteCategory; cms?: boolean }

export const CMS_ROUTE_GROUPS: ReadonlyArray<{ id: CmsRouteCategory; title: string; titleEn: string; routes: ReadonlyArray<CmsRouteDefinition> }> = [
 { id:'main',title:'Основные',titleEn:'Main',routes:[
  {path:'/',title:'Главная',titleEn:'Home',category:'main'},
  {path:'/servers',title:'Серверы',titleEn:'Servers',category:'main'},
  {path:'/community',title:'Сообщества',titleEn:'Community',category:'main'},
  {path:'/support',title:'Поддержка',titleEn:'Support',category:'main'},
  {path:'/about',title:'О проекте',titleEn:'About',category:'main',cms:true},
  {path:'/team',title:'Команда',titleEn:'Team',category:'main',cms:true},
  {path:'/contacts',title:'Контакты',titleEn:'Contacts',category:'main',cms:true},
 ]},
 {id:'game',title:'Игровые',titleEn:'Game',routes:[
  {path:'/rules',title:'Правила',titleEn:'Rules',category:'game'},
  {path:'/wipes',title:'Вайпы',titleEn:'Wipes',category:'game'},
  {path:'/leaderboards',title:'Статистика',titleEn:'Statistics',category:'game'},
  {path:'/profile/:publicId',title:'Профили игроков',titleEn:'Player profiles',category:'game'},
  {path:'/clans',title:'Кланы',titleEn:'Clans',category:'game'},
  {path:'/wiki/guides',title:'Вики / Гайды',titleEn:'Wiki / Guides',category:'game',cms:true},
  {path:'/faq',title:'FAQ',titleEn:'FAQ',category:'game',cms:true},
 ]},
 {id:'store',title:'Магазин',titleEn:'Store',routes:[
  {path:'/store',title:'Магазин',titleEn:'Store',category:'store'},
  {path:'/store/vip',title:'VIP',titleEn:'VIP',category:'store'},
  {path:'/store/vip/success',title:'Подтверждение заказа',titleEn:'Order confirmation',category:'store'},
  {path:'/store/discord-boosts',title:'Discord Boosts',titleEn:'Discord Boosts',category:'store'},
 ]},
 {id:'news',title:'Новости',titleEn:'News',routes:[
  {path:'/news',title:'Новости',titleEn:'News',category:'news'},
  {path:'/news/giveaways',title:'Розыгрыши',titleEn:'Giveaways',category:'news'},
  {path:'/news/barge-spawn',title:'Баржи',titleEn:'Barges',category:'news'},
 ]},
 {id:'tools',title:'Инструменты',titleEn:'Tools',routes:[
  {path:'/tools',title:'Инструменты',titleEn:'Tools',category:'tools'},
  {path:'/tools/raid',title:'Рейд-калькулятор',titleEn:'Raid calculator',category:'tools'},
  {path:'/tools/craft',title:'Крафт',titleEn:'Craft',category:'tools'},
  {path:'/tools/recycler',title:'Переработчик',titleEn:'Recycler',category:'tools'},
  {path:'/tools/binds',title:'Бинды',titleEn:'Binds',category:'tools'},
 ]},
 {id:'account',title:'Аккаунт',titleEn:'Account',routes:[
  {path:'/account',title:'Аккаунт',titleEn:'Account',category:'account'},
  {path:'/link',title:'Привязка аккаунтов',titleEn:'Link accounts',category:'account'},
 ]},
 {id:'legal',title:'Юридические',titleEn:'Legal',routes:[
  {path:'/privacy',title:'Политика конфиденциальности',titleEn:'Privacy policy',category:'legal'},
  {path:'/cookies',title:'Cookies',titleEn:'Cookies',category:'legal'},
  {path:'/terms',title:'Пользовательское соглашение',titleEn:'Terms of service',category:'legal'},
  {path:'/legal/offer',title:'Оферта',titleEn:'Public offer',category:'legal',cms:true},
  {path:'/legal/refunds',title:'Правила возврата',titleEn:'Refund policy',category:'legal',cms:true},
 ]},
]
export const CMS_ROUTE_DEFINITIONS = CMS_ROUTE_GROUPS.flatMap((group) => group.routes)
export function normalizeCmsRoutePath(value: string): string {
 const path = value.trim().replace(/\\/g,'/').replace(/\/{2,}/g,'/')
 if (!path || path === '/') return '/'
 return '/' + path.replace(/^\/+|\/+$/g,'')
}
export function isCmsCatalogPath(path: string): boolean {
 const localizedPath = path.replace(/^\/en(?=\/|$)/, '') || '/'
 const normalized = normalizeCmsRoutePath(localizedPath)
 return CMS_ROUTE_DEFINITIONS.some((route) => {
  const pattern = route.path.split('/').map((segment) => segment.startsWith(':') ? '[^/]+' : segment.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('/')
  return new RegExp('^' + pattern + '$').test(normalized)
 })
}
