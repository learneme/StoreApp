from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey
from moderls import db

class Students(db.Model):
    __tablename__ = "students"

    student_id: Mapped[int] = mapped_column(primary_key=True)
    student_name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    student_family_name: Mapped[str] = mapped_column(String, nullable=False)
    education: Mapped[str] = mapped_column(String, nullable=False)
    number: Mapped[int] = mapped_column(Integer)

    # enrollement
    enrolled: Mapped[list["Enrolls"]] = relationship("Enrolls", back_populates="student")


