#!/bin/bash

# Fix all userContext type declarations

find src/api/routes -name "*.ts" -type f | while read file; do
  # Replace const userContext: UserContext = req.user with const userContext = req.user
  sed -i '' 's/const userContext: UserContext = req\.user/const userContext = req.user/g' "$file"
  
  echo "Fixed: $file"
done

echo "✅ All userContext declaration fixes applied!"
