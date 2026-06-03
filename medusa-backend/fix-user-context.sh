#!/bin/bash

# Fix all req.user type conversions

find src/api/routes -name "*.ts" -type f | while read file; do
  # Replace (req.user as UserContext) with req.user (since we already have the type)
  sed -i '' 's/(req\.user as UserContext)/req.user/g' "$file"
  
  # Replace req.user as UserContext with req.user
  sed -i '' 's/req\.user as UserContext/req.user/g' "$file"
  
  echo "Fixed: $file"
done

echo "✅ All user context type fixes applied!"
