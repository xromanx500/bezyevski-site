/* WHERE EACH PERSON SITS IN THE TREE.
   The tree is built from one person and climbs: every person may have a father
   and a mother, and each of them may have their own. Edit only this file to
   move someone, add a sibling, or record a newly proven parent.

   root  = the person the tree starts from
   par   = "this person's father and mother", by their keys from the people files.
           Use null where a parent is not known:   katerina:["moisey",null]
           Leave a person out entirely when neither parent is known.
   sibs  = brothers and sisters, hanging on the person they belong to
   hypo  = families found in archives whose link to us is not proven
*/
window.TREE={

 root:"roman",

 par:{
  roman    :["evgeny","irina"],

  /* father's side */
  evgeny   :["arkady","zinaida"],
  arkady   :["nekhemia","rahil"],
  rahil    :["avraham","riva"],
  zinaida  :["yosef","beila"],
  yosef    :["yevsey","bluma"],
  beila    :["aron","feiga"],

  /* mother's side */
  irina    :["vladimir","maria"],
  vladimir :["nikolaigvozd","yuliagvozd"],
  maria    :["savva","katerina"],
  savva    :["ivan","anna"],
  katerina :["moisey",null]
 },

 sibs:{
  roman    :["svetlana"],
  arkady   :["misha","timofey"],
  rahil    :["fanya","leonid","isaak"],
  yosef    :["fima"],
  beila    :["zelik"],
  feiga    :["sosya"],
  maria    :["nikolaitsurko"]
 },

 hypo:["rechitsa","movsha","kopat"]
};
