/* WHERE EACH PERSON SITS IN THE TREE.
   Edit this file to move someone, add a sibling or change the order.
   The names are the keys from the people files.

   kids    = the children at the top, side by side
   parents = the couple they were born to
   sides   = the father's side and the mother's side
   couple  = that side's grandparents, side by side
   legs    = the line going back from each of those two grandparents
   rows    = one generation. A row holds GROUPS, and a group is a couple or a
             single person, so two different couples can stand in one row:
               [["yosef","beila"]]                     one couple
               [["yevsey","bluma"],["aron","feiga"]]   his parents, her parents
   extra   = siblings and relatives, under a small heading
   hypo    = families found in archives whose link to us is not proven
*/
window.TREE={
 kids:["roman","svetlana"],
 parents:["evgeny","irina"],
 sides:[
  {s:"f",t:"fside",couple:["arkady","zinaida"],legs:[
    {t:"gfleg",rows:[
       [["nekhemia","rahil"]],
       [["avraham","riva"]]
     ],extra:["misha","timofey","fanya","leonid","isaak"]},
    {t:"gmleg",rows:[
       [["yosef","beila"]],
       [["yevsey","bluma"],["aron","feiga"]]
     ],extra:["fima","zelik","sosya"]}
  ],hypo:["rechitsa","movsha","kopat"]},
  {s:"m",t:"mside",couple:["vladimir","maria"],legs:[
    {t:"mgfleg",rows:[
       [["nikolaigvozd","yuliagvozd"]]
     ],extra:[]},
    {t:"mgmleg",rows:[
       [["savva","katerina"]],
       [["ivan","anna"],["moisey"]]
     ],extra:["nikolaitsurko"]}
  ],hypo:[]}
 ]
};

/* heading above the siblings list */
window.EXTRA={he:"אחים וקרובים",ru:"Братья, сёстры и родня",en:"Siblings and relatives"};
