#!/bin/bash

# Fix all userContext usage to add type assertions

find src/api/routes -name "*.ts" -type f | while read file; do
  # Replace userContext = req.user with userContext = req.user as any
  sed -i '' 's/const userContext = req\.user;/const userContext = req.user as any;/g' "$file"
  
  # Replace function calls with userContext to add type assertion
  sed -i '' 's/(\(userContext\))/(\1 as any)/g' "$file"
  
  echo "Fixed: $file"
done

echo "✅ All userContext usage fixes applied!"
