/* Roman and his parents. */
/* HOW A PERSON IS WRITTEN

   key: P("name he","имя ru","name en", "relation he","родство ru","relation en", {
     side : "f" father's side · "m" mother's side · "me"
     y    : years, e.g. "1908-1983"
     badge: "v" verified · "pr" probable · "f" family memory
     live : 1 for a living person - only name and relation are shown
     hyp  : 1 for a family whose link to us is not proven (dashed box)
     b    : [ T("he","ru","en"), ... ]  the paragraphs of the card
     im   : [["image-file-name", T("caption he","ru","en")], ...]
     src  : "a source address, without https://"
     q    : T(...)  an open question, shown highlighted at the end
   })
   Add a person here, then put the key into content/tree-structure.js.
*/
Object.assign(window.PEOPLE,{
roman:P("רומן בזוייבסקי","Роман Безуевский","Roman Bezyevski","","","",{side:"me",live:1,b:[]}),

svetlana:P("סבטלנה","Светлана","Svetlana","אחות","Сестра","Sister",{side:"me",live:1,b:[]}),

evgeny:P("יבגני בזוייבסקי","Евгений Безуевский","Yevgeny Bezuevsky","אבא","Отец","Father",{side:"f",live:1,badge:"f",b:[
 T("בנם של ארקדי אפשטיין וזינאידה בזוייבסקי. נושא את שם המשפחה של אמו, כי השניים לא נישאו.",
   "Сын Аркадия Эпштейна и Зинаиды Безуевской. Носит фамилию матери, так как они не были женаты.",
   "Son of Arkady Epstein and Zinaida Bezuevskaya. Carries his mother's surname — the two were never married."),
 T("בתעודות הלידה של ילדיו הוא רשום <b>יבגני ארקדייביץ'</b> — כלומר ארקדי הכיר באבהות באופן רשמי, אף שלא נישאו: שם המשפחה של האם, הפטרונים של האב.",
   "В свидетельствах о рождении его детей он записан как <b>Евгений Аркадьевич</b> — то есть отцовство было официально признано, хотя брак не заключался: фамилия матери, отчество отца.",
   "On his children's birth certificates he is recorded as <b>Yevgeny Arkadyevich</b> - the paternity was formally acknowledged even though there was no marriage: the mother's surname, the father's patronymic."),
 T("מצד ארקדי יש לו אח ואחות, מיכאל וטטיאנה, מנישואיו הראשונים של ארקדי למריה בורבן.",
   "По линии Аркадия у него есть брат и сестра, Михаил и Татьяна, от первого брака Аркадия с Марией Бурбан.",
   "On Arkady's side he has a half-brother and half-sister, Mikhail and Tatiana, from Arkady's first marriage to Maria Burban.")]}),

irina:P("אירינה בזוייבסקי, לבית גבוזד","Ирина Безуевская, урожд. Гвоздь","Irina Bezuevskaya, née Gvozd","אמא","Мать","Mother",{side:"m",live:1,badge:"f",b:[
 T("נולדה בקזחסטן, בזמן נסיעת עבודה של אחד ההורים. המשפחה שלה מליטבינוביצ'י הגדולה.",
   "Родилась в Казахстане, во время рабочей командировки одного из родителей. Её семья из Больших Литвиновичей.",
   "Born in Kazakhstan during a parent's work posting. Her family is from Bolshiye Litvinovichi."),
 T("אחיה: ניקולאי, שגר בקלינקוביצ'י ועודנו בחיים, וולדימיר, סרגיי ואיגור שכבר אינם.",
   "Её братья: Николай, живущий в Калинковичах, и Владимир, Сергей и Игорь, которых уже нет.",
   "Her brothers: Nikolai, who lives in Kalinkovichi, and Vladimir, Sergei and Igor, who have died.")]})
});
