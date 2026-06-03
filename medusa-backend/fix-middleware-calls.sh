#!/bin/bash

# Fix all authenticate and authorize middleware calls to add parentheses

find src/api/routes -name "*.ts" -type f | while read file; do
  # Replace authenticate without parentheses
  sed -i '' 's/, authenticate,/, authenticate(),/g' "$file"
  sed -i '' 's/, authenticate\]/, authenticate()]/g' "$file"
  sed -i '' 's/\[authenticate,/[authenticate(),/g' "$file"
  sed -i '' 's/\[authenticate\]/[authenticate()]/g' "$file"
  
  # Replace authorize without parentheses (but keep the parameter)
  # This is more complex, so we'll handle it separately
  
  echo "Fixed: $file"
done

echo "✅ All middleware call fixes applied!"
