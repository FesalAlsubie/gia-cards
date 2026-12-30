// Words of the members' page. After a change: save this file, then double-click UPDATE_ONLINE_PAGE.cmd. The online page has the new words about a minute later.
// lines = the sentences to choose from. post = how the post starts with that sentence. own: false hides "write your own sentence".
window.GIA = {
  mode: 'member', file: 'GIA_Member', own: true,
  ar: {
    title: 'أعلن عضويتك في جمعية ابتكار الألعاب', sub: 'اختر التصميم، واكتب اسمك، ثم احفظ الصورة.', name: '', role: '', plain: 'عضو الجمعية',
    lines: [
      'أعلن بكل فخر عضويتي في جمعية ابتكار الألعاب',
      'يسعدني الانضمام إلى جمعية ابتكار الألعاب',
      'انضممت إلى جمعية ابتكار الألعاب',
      'أبدأ رحلتي مع جمعية ابتكار الألعاب',
      'أنا من فريق جمعية ابتكار الألعاب'
    ],
    roles: ['عضو الجمعية', 'عضو مؤسس', 'عضو الجمعية العمومية', 'عضو مجلس الإدارة', 'مسؤول الحوكمة', 'مسؤول التواصل الاجتماعي', 'مسؤول التدريب', 'مسؤول العلاقات والشراكات'],
    post: '{line}{role}\n\nجمعيتنا أهلية سعودية مرخّصة، تمكّن صنّاع الألعاب السعوديين من ابتكار ألعاب تحمل ثقافتنا إلى العالم.\n\nإذا كنت تطوّر الألعاب أو تريد أن تبدأ، تابع الجمعية.\n\n#جمعية_ابتكار_الألعاب', roleline: '\nمنصبي: {role}.'
  },
  en: {
    title: 'Announce your GIA membership', sub: 'Pick a design, add your name, save it.', name: '', role: '', plain: 'GIA member',
    lines: [
      { line: "Proud to announce I'm a member of GIA", post: "I'm proud to announce that I'm a member of Games Innovation Association (GIA)." },
      { line: 'Happy to join GIA', post: "I'm happy to join Games Innovation Association (GIA)." },
      { line: 'I joined Games Innovation Association', post: 'I joined Games Innovation Association (GIA).' },
      { line: 'Starting my journey with GIA', post: "I'm starting my journey with Games Innovation Association (GIA)." },
      { line: "I'm part of the GIA team", post: "I'm part of the team at Games Innovation Association (GIA)." }
    ],
    roles: ['GIA member', 'Founding member', 'General Assembly member', 'Board member', 'Governance lead', 'Social media lead', 'Training lead', 'Partnerships lead'],
    post: '{line}{role}\n\nGIA is a licensed Saudi non-profit that empowers Saudi game makers to create games that carry our culture to the world.\n\nIf you make games or want to start, follow GIA.\n\n#GamesInnovationAssociation', roleline: '\nMy position: {role}.'
  }
};
