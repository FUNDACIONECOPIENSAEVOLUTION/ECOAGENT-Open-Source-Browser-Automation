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
    if std::env::args().nth(1).as_deref() == Some("--benchmark-stream") {
        return stream_rank(io::stdin().lock(), io::stdout().lock());
    }
    let mut bytes = Vec::new();
    io::stdin().take((MAX + 1) as u64).read_to_end(&mut bytes)?;
    let scores = rank(&bytes).ok_or("invalid rank frame")?;
    use std::io::Write;
    io::stdout().write_all(&scores)?;
    Ok(())
}
// Experimental bounded protocol; not connected to MCP or production.
fn stream_rank(mut input: impl Read, mut output: impl io::Write) -> Result<(), Box<dyn std::error::Error>> {
    for _ in 0..1000 {
        let mut header = [0u8; 4];
        if input.read(&mut header[..1])? == 0 { return Ok(()); }
        input.read_exact(&mut header[1..])?;
        let size = u32::from_be_bytes(header) as usize;
        if size > MAX { return Err("oversized frame".into()); }
        let mut bytes = vec![0; size];
        input.read_exact(&mut bytes)?;
        let scores = rank(&bytes).ok_or("invalid rank frame")?;
        output.write_all(&(scores.len() as u32).to_be_bytes())?;
        output.write_all(&scores)?;
        output.flush()?;
    }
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
    fn stream_multiple_and_invalid_frames() {
        let payload = frame(&[&["x"], &["x", "y"]]);
        let mut request = (payload.len() as u32).to_be_bytes().to_vec();
        request.extend_from_slice(&payload);
        let mut twice = request.clone();
        twice.extend_from_slice(&request);
        let mut output = Vec::new();
        stream_rank(twice.as_slice(), &mut output).unwrap();
        assert_eq!(output, vec![0,0,0,2,1,0,0,0,0,2,1,0]);
        assert!(stream_rank(&[0,2,0,1][..], Vec::new()).is_err());
        assert!(stream_rank(&request[..request.len()-1], Vec::new()).is_err());
        assert!(stream_rank(&[0,0][..], Vec::new()).is_err());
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
