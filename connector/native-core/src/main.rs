// SPDX-License-Identifier: MIT
use std::io::{self, Read};
const MAX: usize = 131072;
const MAX_ITEMS: usize = 10000;

fn number(input: &mut &[u8]) -> Option<usize> {
    let bytes: [u8; 4] = input.get(..4)?.try_into().ok()?;
    *input = &input[4..];
    Some(u32::from_be_bytes(bytes) as usize)
}
fn strings<'a>(input: &mut &'a [u8], max_count: usize) -> Option<Vec<&'a str>> {
    let count = number(input)?;
    if count > max_count { return None; }
    let mut items = Vec::with_capacity(count);
    for _ in 0..count {
        let len = number(input)?;
        let value = std::str::from_utf8(input.get(..len)?).ok()?;
        *input = &input[len..];
        items.push(value);
    }
    Some(items)
}
fn rank(mut input: &[u8]) -> Option<Vec<u8>> {
    if input.len() > MAX { return None; }
    let words = strings(&mut input, 12)?;
    let candidates = strings(&mut input, MAX_ITEMS)?;
    if !input.is_empty() { return None; }
    Some(candidates.iter().map(|s| words.iter().filter(|w| s.contains(**w)).count() as u8).collect())
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut bytes = Vec::new();
    io::stdin().take((MAX + 1) as u64).read_to_end(&mut bytes)?;
    let scores = rank(&bytes).ok_or("invalid rank frame")?;
    use std::io::Write;
    io::stdout().write_all(&scores)?;
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    fn frame(groups: &[&[&str]]) -> Vec<u8> {
        let mut out = Vec::new();
        for group in groups {
            out.extend_from_slice(&(group.len() as u32).to_be_bytes());
            for s in *group {
                out.extend_from_slice(&(s.len() as u32).to_be_bytes());
                out.extend_from_slice(s.as_bytes());
            }
        }
        out
    }
    #[test]
    fn unicode_and_duplicates() {
        let input = frame(&[&["café", "funding", "café"], &["café funding", "other", "funding"]]);
        assert_eq!(rank(&input), Some(vec![3, 0, 1]));
    }
    #[test]
    fn malformed_frames() {
        let mut input = frame(&[&["x"], &["x"]]);
        assert_eq!(rank(&input[..input.len()-1]), None);
        input.push(0);
        assert_eq!(rank(&input), None);
        assert_eq!(rank(&[0,0,0,13]), None);
        assert_eq!(rank(&vec![0;MAX+1]), None);
    }
}
