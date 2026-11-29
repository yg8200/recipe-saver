// Backend errors are English; translate them to Hebrew here. First matching pattern wins.
const TRANSLATIONS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/A recipe with the title '(.+)' already exists/, (m) => `כבר יש מתכון בשם “${m[1]}”.`],
  [/A recipe with this title already exists/, () => 'כבר יש מתכון עם השם הזה.'],
  [/A recipe from this link already exists/, () => 'הקישור הזה כבר חולץ בעבר והמתכון נשמר אצלנו.'],
  [/'title' is required|'title' must be a non-empty string/, () => 'נא לתת למתכון שם.'],
  [/'ingredients' is required|'ingredients' must be a non-empty list/, () => 'נא להוסיף לפחות מצרך אחד.'],
  [/'instructions' is required|'instructions' must be a non-empty list/, () => 'נא להוסיף לפחות שלב אחד.'],
  [/must be a non-negative integer/, () => 'זמנים ומספר מנות חייבים להיות מספרים שלמים.'],
  [/'url' field is required/, () => 'נא להדביק קישור.'],
  [/Failed to fetch recipe webpage/, () => 'לא הצלחנו לפתוח את הדף. בדקו שהקישור תקין ושהאתר זמין.'],
  [/Could not extract readable text/, () => 'לא נמצא בדף טקסט שאפשר לקרוא.'],
  [/Invalid YouTube URL/, () => 'קישור היוטיוב אינו תקין.'],
  [/transcript is unavailable|Could not retrieve the video transcript/, () => 'לא נמצא מתכון בתיאור הסרטון, ואין לו תמלול זמין.'],
  [/Could not read this Facebook post/, () => 'לא הצלחנו לקרוא את הפוסט בפייסבוק. ייתכן שהוא פרטי או שפייסבוק חסם את הבקשה.'],
  [/complete recipe in the Facebook post caption/, () => 'לא נמצא מתכון מלא בטקסט של הפוסט. נתמכים רק מתכונים שכתובים בטקסט הפוסט.'],
  [/Could not find a complete recipe/, () => 'לא הצלחנו למצוא מתכון מלא בסרטון.'],
  [/No ingredients were found/, () => 'לא נמצאו מצרכים במקור הזה.'],
  [/No instructions were found/, () => 'לא נמצאו הוראות הכנה במקור הזה.'],
  [/valid recipe title|did not return a valid JSON/, () => 'לא הצלחנו לזהות כאן מתכון.'],
  [/No image file provided|Empty file name/, () => 'לא נבחרה תמונה.'],
  [/too large/, () => 'התמונה גדולה מדי (עד 16MB).'],
  [/not a valid or supported image/, () => 'הקובץ אינו תמונה תקינה. נסו JPEG, PNG או HEIC.'],
  [/A folder with the name '(.+)' already exists/, (m) => `כבר יש תיקייה בשם “${m[1]}”.`],
  [/'name' is required/, () => 'נא לתת לתיקייה שם.'],
  [/'name' must be at most/, () => 'שם התיקייה ארוך מדי (עד 100 תווים).'],
  [/Folder with id \d+ not found/, () => 'התיקייה לא נמצאה.'],
  [/'rating' must be/, () => 'הדירוג חייב להיות בין 1 ל־5 כוכבים.'],
  [/Recipe with id \d+ not found/, () => 'המתכון לא נמצא.'],
  [/'query' is required|'query' must not be blank|'query' must be a string/, () => 'נא לכתוב איזה מתכון לחפש.'],
  [/'query' must be at most/, () => 'החיפוש ארוך מדי (עד 300 תווים).'],
  [/Recipe search is unavailable/, () => 'החיפוש לא זמין כרגע. נסו שוב בעוד רגע.'],
  [/Request body must be a valid JSON/, () => 'הבקשה אינה תקינה.'],
]

export function translateError(status: number, message: string): string {
  for (const [pattern, toHebrew] of TRANSLATIONS) {
    const match = message.match(pattern)
    if (match) return toHebrew(match)
  }
  // Unknown message: log the original, show a generic Hebrew one
  console.error(`API error ${status}: ${message}`)
  if (status === 404) return 'לא נמצא.'
  if (status >= 500) return 'משהו השתבש בשרת. נסו שוב בעוד רגע.'
  return 'משהו השתבש. נסו שוב.'
}
