function getMonthName(num) {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  if (num >= 1 && num <= 12) {
    return months[num - 1];
  } else {
    return "Invalid Month";
  }
}

module.exports = getMonthName;
// Testing with console.log
console.log(getMonthName(1));   // January
console.log(getMonthName(12));  // December
console.log(getMonthName(5));   // May
console.log(getMonthName(0));   // Invalid Month
console.log(getMonthName(13));  // Invalid Month