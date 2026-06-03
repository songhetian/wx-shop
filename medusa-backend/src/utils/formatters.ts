/**
 * Formatting Utilities
 * 
 * Functions for formatting data for display or storage.
 */

/**
 * Format phone number with masking (138****5678)
 */
export function maskPhone(phone: string): string {
  if (!phone || phone.length !== 11) {
    return phone;
  }
  return phone.substring(0, 3) + "****" + phone.substring(7);
}

/**
 * Format email with masking (u***@example.com)
 */
export function maskEmail(email: string): string {
  if (!email || !email.includes("@")) {
    return email;
  }
  const [username, domain] = email.split("@");
  if (username.length <= 1) {
    return email;
  }
  return username[0] + "***@" + domain;
}

/**
 * Format price in cents to yuan (19900 -> "199.00")
 */
export function formatPrice(cents: number): string {
  return (cents / 100).toFixed(2);
}

/**
 * Parse price in yuan to cents ("199.00" -> 19900)
 */
export function parsePrice(yuan: string | number): number {
  const amount = typeof yuan === "string" ? parseFloat(yuan) : yuan;
  return Math.round(amount * 100);
}

/**
 * Format date to ISO string
 */
export function formatDate(date: Date): string {
  return date.toISOString();
}

/**
 * Generate unique order number (yyyyMMddHHmmss + 6 random digits)
 */
export function generateOrderNumber(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  const random = String(Math.floor(Math.random() * 1000000)).padStart(6, "0");

  return `${year}${month}${day}${hours}${minutes}${seconds}${random}`;
}
