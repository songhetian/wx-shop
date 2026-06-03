#!/bin/bash

# Fix all catch (error) to catch (error: unknown) and add type assertions

find src -name "*.ts" -type f | while read file; do
  # Replace catch (error) with catch (error: unknown)
  sed -i '' 's/catch (error)/catch (error: unknown)/g' "$file"
  
  # Replace error.message with (error as Error).message
  sed -i '' 's/error\.message/(error as Error).message/g' "$file"
  
  # Replace error.response with (error as any).response
  sed -i '' 's/error\.response/(error as any).response/g' "$file"
  
  # Replace error.code with (error as any).code
  sed -i '' 's/error\.code/(error as any).code/g' "$file"
  
  echo "Fixed: $file"
done

echo "✅ All error type fixes applied!"
