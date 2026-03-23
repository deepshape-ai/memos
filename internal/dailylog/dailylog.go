package dailylog

import (
	"fmt"
	"strings"
	"time"
)

const (
	MemoTypeFilterEquals    = `memo_type == "DAILY_LOG"`
	MemoTypeFilterNotEquals = `memo_type != "DAILY_LOG"`
)

func NormalizeContent(content string) string {
	content = strings.ReplaceAll(content, "\r\n", "\n")
	content = strings.ReplaceAll(content, "\r", "\n")
	return strings.TrimSpace(content)
}

func ValidateContent(content string) error {
	normalized := NormalizeContent(content)
	for index, line := range strings.Split(normalized, "\n") {
		if strings.TrimSpace(line) == "" {
			continue
		}
		if strings.HasPrefix(line, " ") || strings.HasPrefix(line, "\t") {
			return fmt.Errorf("daily log line %d must be flat", index+1)
		}
		if strings.HasPrefix(strings.TrimSpace(line), "====") {
			return fmt.Errorf("daily log line %d must not contain day separators", index+1)
		}
		if len(line) > 0 && strings.ContainsRune("*+-?", rune(line[0])) && !strings.HasPrefix(line, fmt.Sprintf("%c ", line[0])) {
			return fmt.Errorf("daily log line %d has an invalid prefix", index+1)
		}
	}
	return nil
}

func IsToday(createdTs int64) bool {
	created := time.Unix(createdTs, 0)
	return time.Since(created) < 36*time.Hour
}

func BuildDateFilter(startTs, endTs *int64) string {
	parts := []string{MemoTypeFilterEquals}
	if startTs != nil {
		parts = append(parts, fmt.Sprintf("created_ts >= %d", *startTs))
	}
	if endTs != nil {
		parts = append(parts, fmt.Sprintf("created_ts < %d", *endTs))
	}
	return strings.Join(parts, " && ")
}
