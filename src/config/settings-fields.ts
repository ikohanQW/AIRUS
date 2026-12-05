export const settingsSections = [
  {title:"Бренд",fields:[
    ["name","Название компании"],["wordmark","Название в логотипе"],["slogan","Слоган"],
    ["logo","Логотип для светлого фона"],["logoLight","Логотип для тёмного фона"],["favicon","Favicon"],
    ["ink","Основной цвет","color"],["accent","Акцентный цвет","color"],
  ]},
  {title:"Контактные данные и реквизиты",fields:[
    ["phone","Телефон"],["email","Электронная почта","email"],["address","Фактический адрес"],["legalAddress","Юридический адрес"],
    ["hours","Режим работы"],["mapUrl","Ссылка на карту для фактического адреса"],["mapEmbedUrl","Адрес виджета Яндекс Карт"],["legalName","Юридическое название"],["inn","ИНН"],
    ["kpp","КПП"],["ogrn","ОГРН"],["companyCard","PDF с карточкой предприятия"],
    ["social","Соцсети и мессенджеры","links"],
  ]},
  {title:"Навигация",fields:[["navigation","Верхнее меню","links"],["footer","Ссылки подвала","links"]]},
  {title:"Поисковая оптимизация",fields:[
    ["seoDescription","Описание сайта"],["ogImage","Фото для социальных сетей"],
    ["googleVerification","Код Google Search Console"],["yandexVerification","Код Яндекс Вебмастера"],
  ]},
  {title:"Персональные данные",fields:[
    ["consentVersion","Версия согласия"],["legalApproved","Документы утверждены владельцем","check"],
    ["retentionDays","Срок хранения заявок, дней. 0 — без автоудаления","number"],
  ]},
  {title:"Уведомления и аналитика",fields:[
    ["emailNotifications","Уведомления по электронной почте","check"],["telegramNotifications","Уведомления Telegram","check"],
    ["metrikaId","ID Яндекс Метрики"],["gaId","ID Google Analytics"],
  ]},
] as const;
