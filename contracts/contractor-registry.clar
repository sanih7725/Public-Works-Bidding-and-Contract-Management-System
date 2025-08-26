;; Public Works Contractor Registry
;; Manages contractor profiles, qualifications, and bonding verification

;; Constants
(define-constant CONTRACT-OWNER tx-sender)
(define-constant ERR-NOT-AUTHORIZED (err u100))
(define-constant ERR-CONTRACTOR-EXISTS (err u101))
(define-constant ERR-CONTRACTOR-NOT-FOUND (err u102))
(define-constant ERR-INVALID-INPUT (err u103))
(define-constant ERR-INSUFFICIENT-BOND (err u104))
(define-constant ERR-CONTRACTOR-SUSPENDED (err u105))

;; Data Variables
(define-data-var next-contractor-id uint u1)
(define-data-var min-bond-amount uint u100000) ;; Minimum bond requirement

;; Data Maps
(define-map contractors
  { contractor-id: uint }
  {
    name: (string-ascii 100),
    license-number: (string-ascii 50),
    bond-amount: uint,
    insurance-verified: bool,
    performance-rating: uint, ;; 1-10 scale
    active-status: bool,
    registration-date: uint,
    last-updated: uint,
    completed-projects: uint,
    total-contract-value: uint
  }
)

(define-map contractor-by-license
  { license-number: (string-ascii 50) }
  { contractor-id: uint }
)

(define-map contractor-admins
  { admin: principal }
  { authorized: bool }
)

;; Authorization Functions
(define-private (is-contract-owner)
  (is-eq tx-sender CONTRACT-OWNER)
)

(define-private (is-authorized-admin)
  (or
    (is-contract-owner)
    (default-to false (get authorized (map-get? contractor-admins { admin: tx-sender })))
  )
)

;; Admin Management
(define-public (add-admin (admin principal))
  (begin
    (asserts! (is-contract-owner) ERR-NOT-AUTHORIZED)
    (ok (map-set contractor-admins { admin: admin } { authorized: true }))
  )
)

(define-public (remove-admin (admin principal))
  (begin
    (asserts! (is-contract-owner) ERR-NOT-AUTHORIZED)
    (ok (map-delete contractor-admins { admin: admin }))
  )
)

;; Contractor Registration
(define-public (register-contractor
  (name (string-ascii 100))
  (license-number (string-ascii 50))
  (bond-amount uint)
  (insurance-verified bool))
  (let
    (
      (contractor-id (var-get next-contractor-id))
      (current-block block-height)
    )
    (begin
      ;; Validate inputs
      (asserts! (> (len name) u0) ERR-INVALID-INPUT)
      (asserts! (> (len license-number) u0) ERR-INVALID-INPUT)
      (asserts! (>= bond-amount (var-get min-bond-amount)) ERR-INSUFFICIENT-BOND)

      ;; Check if license already exists
      (asserts! (is-none (map-get? contractor-by-license { license-number: license-number })) ERR-CONTRACTOR-EXISTS)

      ;; Create contractor record
      (map-set contractors
        { contractor-id: contractor-id }
        {
          name: name,
          license-number: license-number,
          bond-amount: bond-amount,
          insurance-verified: insurance-verified,
          performance-rating: u5, ;; Default rating
          active-status: true,
          registration-date: current-block,
          last-updated: current-block,
          completed-projects: u0,
          total-contract-value: u0
        }
      )

      ;; Create license lookup
      (map-set contractor-by-license
        { license-number: license-number }
        { contractor-id: contractor-id }
      )

      ;; Increment next ID
      (var-set next-contractor-id (+ contractor-id u1))

      (ok contractor-id)
    )
  )
)

;; Update Contractor Information
(define-public (update-contractor-bond (contractor-id uint) (new-bond-amount uint))
  (let
    (
      (contractor (unwrap! (map-get? contractors { contractor-id: contractor-id }) ERR-CONTRACTOR-NOT-FOUND))
    )
    (begin
      (asserts! (is-authorized-admin) ERR-NOT-AUTHORIZED)
      (asserts! (>= new-bond-amount (var-get min-bond-amount)) ERR-INSUFFICIENT-BOND)

      (ok (map-set contractors
        { contractor-id: contractor-id }
        (merge contractor {
          bond-amount: new-bond-amount,
          last-updated: block-height
        })
      ))
    )
  )
)

(define-public (update-insurance-status (contractor-id uint) (verified bool))
  (let
    (
      (contractor (unwrap! (map-get? contractors { contractor-id: contractor-id }) ERR-CONTRACTOR-NOT-FOUND))
    )
    (begin
      (asserts! (is-authorized-admin) ERR-NOT-AUTHORIZED)

      (ok (map-set contractors
        { contractor-id: contractor-id }
        (merge contractor {
          insurance-verified: verified,
          last-updated: block-height
        })
      ))
    )
  )
)

(define-public (update-performance-rating (contractor-id uint) (rating uint))
  (let
    (
      (contractor (unwrap! (map-get? contractors { contractor-id: contractor-id }) ERR-CONTRACTOR-NOT-FOUND))
    )
    (begin
      (asserts! (is-authorized-admin) ERR-NOT-AUTHORIZED)
      (asserts! (and (>= rating u1) (<= rating u10)) ERR-INVALID-INPUT)

      (ok (map-set contractors
        { contractor-id: contractor-id }
        (merge contractor {
          performance-rating: rating,
          last-updated: block-height
        })
      ))
    )
  )
)

(define-public (suspend-contractor (contractor-id uint))
  (let
    (
      (contractor (unwrap! (map-get? contractors { contractor-id: contractor-id }) ERR-CONTRACTOR-NOT-FOUND))
    )
    (begin
      (asserts! (is-authorized-admin) ERR-NOT-AUTHORIZED)

      (ok (map-set contractors
        { contractor-id: contractor-id }
        (merge contractor {
          active-status: false,
          last-updated: block-height
        })
      ))
    )
  )
)

(define-public (reactivate-contractor (contractor-id uint))
  (let
    (
      (contractor (unwrap! (map-get? contractors { contractor-id: contractor-id }) ERR-CONTRACTOR-NOT-FOUND))
    )
    (begin
      (asserts! (is-authorized-admin) ERR-NOT-AUTHORIZED)

      (ok (map-set contractors
        { contractor-id: contractor-id }
        (merge contractor {
          active-status: true,
          last-updated: block-height
        })
      ))
    )
  )
)

;; Project Completion Tracking
(define-public (record-project-completion (contractor-id uint) (contract-value uint))
  (let
    (
      (contractor (unwrap! (map-get? contractors { contractor-id: contractor-id }) ERR-CONTRACTOR-NOT-FOUND))
    )
    (begin
      (asserts! (is-authorized-admin) ERR-NOT-AUTHORIZED)

      (ok (map-set contractors
        { contractor-id: contractor-id }
        (merge contractor {
          completed-projects: (+ (get completed-projects contractor) u1),
          total-contract-value: (+ (get total-contract-value contractor) contract-value),
          last-updated: block-height
        })
      ))
    )
  )
)

;; Qualification Verification
(define-read-only (is-contractor-qualified (contractor-id uint))
  (match (map-get? contractors { contractor-id: contractor-id })
    contractor
    (and
      (get active-status contractor)
      (get insurance-verified contractor)
      (>= (get bond-amount contractor) (var-get min-bond-amount))
      (>= (get performance-rating contractor) u3) ;; Minimum rating of 3
    )
    false
  )
)

(define-read-only (can-bid-on-project (contractor-id uint) (project-value uint))
  (match (map-get? contractors { contractor-id: contractor-id })
    contractor
    (and
      (is-contractor-qualified contractor-id)
      (>= (get bond-amount contractor) (/ project-value u10)) ;; Bond must be at least 10% of project value
    )
    false
  )
)

;; Read-only Functions
(define-read-only (get-contractor (contractor-id uint))
  (map-get? contractors { contractor-id: contractor-id })
)

(define-read-only (get-contractor-by-license (license-number (string-ascii 50)))
  (match (map-get? contractor-by-license { license-number: license-number })
    license-record
    (map-get? contractors { contractor-id: (get contractor-id license-record) })
    none
  )
)

(define-read-only (get-next-contractor-id)
  (var-get next-contractor-id)
)

(define-read-only (get-min-bond-amount)
  (var-get min-bond-amount)
)

;; Admin Functions
(define-public (set-min-bond-amount (amount uint))
  (begin
    (asserts! (is-contract-owner) ERR-NOT-AUTHORIZED)
    (asserts! (> amount u0) ERR-INVALID-INPUT)
    (ok (var-set min-bond-amount amount))
  )
)

(define-read-only (is-admin (user principal))
  (or
    (is-eq user CONTRACT-OWNER)
    (default-to false (get authorized (map-get? contractor-admins { admin: user })))
  )
)
